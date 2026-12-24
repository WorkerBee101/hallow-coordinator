// Snowman Helper: a menu bar app (⛄) that posts snowman photos from one group text to the neighborhood app.
import AppKit
import ServiceManagement

final class Helper: NSObject, NSApplicationDelegate {
    let store = Store(folder: FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Snowman Helper"))
    lazy var cloud: Cloud = {
        let i = Bundle.main.infoDictionary!
        return Cloud(base: URL(string: i["AppURL"] as! String)!, key: i["AppKey"] as! String, store: store)
    }()
    let site = Bundle.main.infoDictionary!["AppSite"] as! String
    let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
    let work = DispatchQueue(label: "sync")
    var status = "Starting…", canRead = false, connected = false, busy = false
    var awake: NSObjectProtocol?

    func applicationDidFinishLaunching(_ n: Notification) {
        // Without an Edit menu, paste doesn't work in the code box.
        let main = NSMenu(), edit = NSMenuItem(), sub = NSMenu(title: "Edit")
        sub.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        sub.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        edit.submenu = sub; main.addItem(edit); NSApp.mainMenu = main
        item.button?.title = "⛄"; item.button?.setAccessibilityLabel("Snowman Helper")
        awake = ProcessInfo.processInfo.beginActivity(options: .userInitiatedAllowingIdleSystemSleep, reason: "Checking for snowman photos")
        canRead = (try? MessagesDB()) != nil
        rebuild(); check()
        Timer.scheduledTimer(withTimeInterval: 60, repeats: true) { [weak self] _ in self?.check() }
        if !canRead { askAccess() }
    }

    func rebuild() {
        let m = NSMenu(), s = store.saved
        func add(_ t: String, _ a: Selector?) { let i = NSMenuItem(title: t, action: a, keyEquivalent: ""); i.target = self; m.addItem(i) }
        add(status, nil)
        add(s.threadGuids.isEmpty ? "No thread picked" : "Thread: " + s.threadName, nil)
        m.addItem(.separator())
        if !canRead { add("Allow reading Messages…", #selector(askAccess)) }
        add("Connect to the app…", #selector(connect))
        add("Pick the group thread…", #selector(pickThread))
        m.addItem(.separator())
        add("Check now", #selector(check))
        add(s.paused ? "Resume" : "Pause", #selector(togglePause))
        add("Open the snowman page", #selector(openSite))
        add("Open when I log in", #selector(toggleLogin))
        m.items.last?.state = SMAppService.mainApp.status == .enabled ? .on : .off
        m.addItem(.separator())
        add("Quit", #selector(quit))
        item.menu = m
        item.button?.title = canRead && connected && !s.threadGuids.isEmpty && !s.paused ? "⛄" : "⛄!"
    }

    @objc func check() {
        guard !busy else { return }
        if store.saved.paused { status = "Paused"; rebuild(); return }
        busy = true
        work.async { [self] in
            var line: String, ok = false, readable = false
            do {
                readable = (try? MessagesDB()) != nil
                let r = try runSync(cloud: cloud, store: store); ok = true
                let time = DateFormatter.localizedString(from: Date(), dateStyle: .none, timeStyle: .short)
                if r.game == nil { line = "Connected. Set up the game in the app first." }
                else if store.saved.threadGuids.isEmpty { line = "Connected. Now pick the group thread." }
                else {
                    line = "Checked at \(time)"
                    if r.sent > 0 { line += ", posted \(r.sent)" }
                    if r.waiting > 0 { line += ", \(r.waiting) waiting for you in the app" }
                    if r.notReady > 0 { line += ", \(r.notReady) still downloading" }
                    if r.unreadable > 0 { line += ", \(r.unreadable) couldn't be opened" }
                }
            } catch { line = error.localizedDescription }
            DispatchQueue.main.async { [self] in status = line; connected = ok; canRead = readable; busy = false; rebuild() }
        }
    }

    func alert(_ title: String, _ text: String, _ buttons: [String], _ view: NSView? = nil) -> Int {
        NSApp.activate(ignoringOtherApps: true)
        let a = NSAlert(); a.messageText = title; a.informativeText = text; buttons.forEach { a.addButton(withTitle: $0) }
        a.accessoryView = view; if let v = view { a.window.initialFirstResponder = v }
        return a.runModal().rawValue - NSApplication.ModalResponse.alertFirstButtonReturn.rawValue
    }

    @objc func askAccess() {
        if alert("Let the helper read Messages", "macOS keeps Messages private, so you have to allow this yourself. In the settings page that opens, turn on Snowman Helper under Full Disk Access, then choose Quit & Reopen.\n\nThe helper only opens the one group thread you pick, and only sends photos that say “snowman”.", ["Open Settings", "Later"]) == 0 {
            NSWorkspace.shared.open(URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles")!)
        }
    }
    @objc func connect() {
        let box = NSTextField(frame: NSRect(x: 0, y: 0, width: 240, height: 24)); box.placeholderString = "XXXX-XXXX-XXXX"
        guard alert("Connect to the app", "In the app, open Snowman, then Group text > Connect, and type the code here.", ["Connect", "Cancel"], box) == 0 else { return }
        let code = box.stringValue
        work.async { [self] in
            let r = Result { try cloud.connect(code: code) }
            DispatchQueue.main.async { [self] in
                switch r {
                case .success: if store.saved.threadGuids.isEmpty { pickThread() }; check()
                case .failure(let e): _ = alert("That didn't connect", e.localizedDescription, ["OK"])
                }
            }
        }
    }
    @objc func pickThread() {
        guard let list = try? MessagesDB().groups() else { askAccess(); return }
        guard !list.isEmpty else { _ = alert("No group threads here", "Messages on this Mac has no group threads. On your iPhone, check Settings > Apps > Messages > Text Message Forwarding, and that this Mac uses the same Apple Account.", ["OK"]); return }
        let menu = NSPopUpButton(frame: NSRect(x: 0, y: 0, width: 420, height: 26))
        let day = DateFormatter(); day.dateStyle = .medium
        for t in list {
            let who = t.people.prefix(4).map { $0.contains("@") ? $0 : "…" + $0.suffix(4) }.joined(separator: ", ")
            // addItem(withTitle:) would drop an earlier thread with the same title
            menu.menu?.addItem(NSMenuItem(title: "\(t.name.isEmpty ? who : t.name) (\(t.people.count + 1) people, last text \(t.lastMessage.map(day.string) ?? "never"))", action: nil, keyEquivalent: ""))
        }
        guard alert("Which group thread?", "The helper reads only this one. Threads without a name show the last digits of a few numbers.", ["Use this thread", "Cancel"], menu) == 0 else { return }
        let t = list[menu.indexOfSelectedItem]
        do { try store.change { $0.threadGuids = t.guids; $0.threadName = t.name.isEmpty ? "\(t.people.count + 1) people" : t.name } } catch { _ = alert("That didn't save", error.localizedDescription, ["OK"]) }
        rebuild(); check()
    }
    @objc func togglePause() { try? store.change { $0.paused.toggle() }; rebuild(); check() }
    @objc func openSite() { NSWorkspace.shared.open(URL(string: site)!) }
    @objc func toggleLogin() {
        do { if SMAppService.mainApp.status == .enabled { try SMAppService.mainApp.unregister() } else { try SMAppService.mainApp.register() } }
        catch { _ = alert("That didn't work", error.localizedDescription, ["OK"]) }
        rebuild()
    }
    @objc func quit() { NSApp.terminate(nil) }
}

let app = NSApplication.shared
let helper = Helper()
app.delegate = helper
app.setActivationPolicy(.accessory)
app.run()
