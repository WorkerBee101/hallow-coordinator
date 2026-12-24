// Talks to the app's database, and decides what still needs sending.
import CryptoKit
import Foundation

struct Game { let title: String; let starts: Date; let ends: Date }

/// What the helper remembers. Kept in a file only this Mac user can read. It holds no messages or phone numbers.
struct Saved: Codable {
    var refreshToken: String?
    var threadGuids: [String] = []
    var threadName = ""
    var done: Set<String> = []       // fingerprints of texts already sent
    var paused = false
}

final class Store {
    let file: URL
    private(set) var saved: Saved
    private let lock = NSLock()
    init(folder: URL) {
        file = folder.appendingPathComponent("settings.json")
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        saved = (try? JSONDecoder().decode(Saved.self, from: Data(contentsOf: file))) ?? Saved()
    }
    func change(_ f: (inout Saved) -> Void) throws {
        lock.lock(); defer { lock.unlock() }
        f(&saved)
        try JSONEncoder().encode(saved).write(to: file, options: .atomic)
        try FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: file.path)
    }
}

final class Cloud {
    let base: URL, key: String, store: Store
    private var token: String?, tokenEnds = Date.distantPast, userID = ""
    init(base: URL, key: String, store: Store) { self.base = base; self.key = key; self.store = store }

    struct HTTPProblem: LocalizedError { let status: Int; let message: String; var errorDescription: String? { message } }

    private func send(_ path: String, _ body: Data, type: String = "application/json", signedIn: Bool = true) throws -> Any? {
        var r = URLRequest(url: URL(string: base.absoluteString + path)!, timeoutInterval: 45)
        r.httpMethod = "POST"; r.httpBody = body
        r.setValue(key, forHTTPHeaderField: "apikey")
        r.setValue(type, forHTTPHeaderField: "Content-Type")
        r.setValue("Bearer " + (signedIn ? try accessToken() : key), forHTTPHeaderField: "Authorization")
        var result: Result<Any?, Error> = .failure(Problem("No answer"))
        let wait = DispatchSemaphore(value: 0)
        URLSession.shared.dataTask(with: r) { d, resp, e in
            let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
            let json = d.flatMap { try? JSONSerialization.jsonObject(with: $0, options: .fragmentsAllowed) }
            if let e = e { result = .failure(e) } else if (200..<300).contains(code) { result = .success(json) } else {
                let o = json as? [String: Any]
                result = .failure(HTTPProblem(status: code, message: (o?["message"] ?? o?["msg"] ?? o?["error_description"]) as? String ?? "The app answered with error \(code)"))
            }
            wait.signal()
        }.resume()
        wait.wait()
        return try result.get()
    }
    private func json(_ o: [String: Any]) throws -> Data { try JSONSerialization.data(withJSONObject: o) }

    private func keep(_ answer: Any?) throws {
        guard let o = answer as? [String: Any], let t = o["access_token"] as? String, let r = o["refresh_token"] as? String,
              let u = (o["user"] as? [String: Any])?["id"] as? String else { throw Problem("Sign-in didn't work") }
        token = t; userID = u.lowercased(); tokenEnds = Date().addingTimeInterval((o["expires_in"] as? Double ?? 3600) - 120)
        try store.change { $0.refreshToken = r }     // each refresh token works once, so save the new one right away
    }
    private func accessToken() throws -> String {
        if let t = token, Date() < tokenEnds { return t }
        guard let r = store.saved.refreshToken else { throw Problem("Not connected to the app yet") }
        try keep(send("/auth/v1/token?grant_type=refresh_token", json(["refresh_token": r]), signedIn: false))
        return token!
    }
    private func rpc(_ name: String, _ args: [String: Any] = [:]) throws -> Any? { try send("/rest/v1/rpc/" + name, json(args)) }

    private func game(_ answer: Any?) throws -> Game? {
        guard let o = answer as? [String: Any], o["connected"] as? Bool == true else { throw Problem("Not connected. Get a new code in the app.") }
        guard let a = o["starts_at"] as? Double, let b = o["ends_at"] as? Double else { return nil }
        return Game(title: o["title"] as? String ?? "Snowman game", starts: Date(timeIntervalSince1970: a), ends: Date(timeIntervalSince1970: b))
    }
    func connect(code: String) throws {
        if store.saved.refreshToken == nil { try keep(send("/auth/v1/signup", json(["data": [String: Any]()]), signedIn: false)) }
        _ = try game(rpc("text_connect", ["code": code]))
    }
    func hello() throws -> Game? { try game(rpc("text_hello")) }

    /// Uploads the photo, then the post. The file name comes from the message, so trying again can't make a second copy.
    func post(_ t: SnowmanText, jpeg: Data) throws -> String {
        _ = try accessToken()
        let path = "\(userID)/\(fingerprint(t.guid)).jpg"
        do { _ = try send("/storage/v1/object/photos/" + path, jpeg, type: "image/jpeg") } catch let e as HTTPProblem where e.status == 409 || e.message.contains("already exists") {}
        let when = ISO8601DateFormatter().string(from: t.sent)
        return try rpc("text_in", ["guid": t.guid, "sender": t.sender, "body": String(t.body.prefix(200)), "sent_at": when, "path": path]) as? String ?? "?"
    }
}
func fingerprint(_ s: String) -> String { SHA256.hash(data: Data(s.utf8)).prefix(16).map { String(format: "%02x", $0) }.joined() }

struct Report { var game: Game?; var sent = 0; var waiting = 0; var notReady = 0; var unreadable = 0 }

/// One check: read the chosen thread between the game's start and end, and send any snowman photo not sent before.
func runSync(cloud: Cloud, store: Store, dbPath: String = MessagesDB.standardPath, now: Date = Date()) throws -> Report {
    var rep = Report()
    let db = try MessagesDB(path: dbPath)
    rep.game = try cloud.hello()
    guard let g = rep.game, !store.saved.threadGuids.isEmpty else { return rep }
    let near: TimeInterval = 180     // look a little past both ends for words that go with a photo
    let all = try db.messages(in: store.saved.threadGuids, from: g.starts.addingTimeInterval(-near), to: min(g.ends, now).addingTimeInterval(near))
    for t in pickSnowmanTexts(all) where t.sent >= g.starts && t.sent < g.ends && !store.saved.done.contains(fingerprint(t.guid)) {
        guard FileManager.default.isReadableFile(atPath: t.photo) else { rep.notReady += 1; continue }   // still downloading from iCloud
        guard let jpeg = try? cleanJPEG(t.photo) else { rep.unreadable += 1; continue }
        let r = try cloud.post(t, jpeg: jpeg)
        if r == "waiting" { rep.waiting += 1 } else if r == "posted" { rep.sent += 1 }
        try store.change { $0.done.insert(fingerprint(t.guid)) }
    }
    return rep
}
