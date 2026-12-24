import Foundation
import ImageIO

var bad = 0
func expect(_ ok: Bool, _ what: String) { print(ok ? "ok   " : "FAIL ", what); if !ok { bad += 1 } }
let dir = URL(fileURLWithPath: CommandLine.arguments[1]), dbPath = dir.appendingPathComponent("chat.db").path
let folder = dir.appendingPathComponent("saved"); try? FileManager.default.removeItem(at: folder)

let groups = try MessagesDB(path: dbPath).groups()
expect(groups.count == 2, "lists the two group threads, not the one-to-one chat")
expect(groups[0].name == "The Hood" && groups[0].guids.count == 2, "treats the iMessage and SMS halves as one thread")
expect((try? MessagesDB(path: "/nope/chat.db")) == nil, "says so when Messages can't be read")

let jpeg = try cleanJPEG(dir.appendingPathComponent("snowman.jpg").path)
let props = { (s: CGImageSource) in CGImageSourceCopyPropertiesAtIndex(s, 0, nil) as! [CFString: Any] }
let before = props(CGImageSourceCreateWithURL(dir.appendingPathComponent("snowman.jpg") as CFURL, nil)!), after = props(CGImageSourceCreateWithData(jpeg as CFData, nil)!)
expect(before[kCGImagePropertyGPSDictionary] != nil && after[kCGImagePropertyGPSDictionary] == nil, "removes the photo's location")
expect(after[kCGImagePropertyPixelWidth] as? Int == 1200 && after[kCGImagePropertyPixelHeight] as? Int == 1600, "turns the photo upright and shrinks it")

var store = Store(folder: folder)
var cloud = Cloud(base: URL(string: "http://127.0.0.1:8799")!, key: "k", store: store)
expect((try? runSync(cloud: cloud, store: store, dbPath: dbPath)) == nil, "sends nothing before it is connected")
expect((try? cloud.connect(code: "BAD")) == nil, "refuses a wrong code")
try cloud.connect(code: "GOOD")
expect(try runSync(cloud: cloud, store: store, dbPath: dbPath).sent == 0, "sends nothing before a thread is picked")
try store.change { $0.threadGuids = groups[0].guids }
expect((try? runSync(cloud: cloud, store: store, dbPath: dbPath)) == nil, "reports a server error")
let r = try runSync(cloud: cloud, store: store, dbPath: dbPath)
expect(r.sent == 4 && r.notReady == 1, "then sends the 4 snowman photos and waits for the one still downloading (\(r))")
store = Store(folder: folder); cloud = Cloud(base: cloud.base, key: "k", store: store)
expect(try runSync(cloud: cloud, store: store, dbPath: dbPath).sent == 0, "sends nothing twice after a restart")
let mode = try FileManager.default.attributesOfItem(atPath: store.file.path)[.posixPermissions] as? Int
expect(mode == 0o600, "keeps its settings private")

let log = try String(contentsOf: dir.appendingPathComponent("server.log"), encoding: .utf8).split(separator: "\n").map { try JSONSerialization.jsonObject(with: Data($0.utf8)) as! [Any] }
let texts = log.filter { $0[0] as? String == "text" }.map { $0[1] as! [String: Any] }
expect(texts.map { $0["guid"] as! String } == ["M2", "M3", "M4", "M13"], "sent only the right texts: \(texts.map { $0["guid"]! })")
expect(texts.map { $0["sender"] as! String } == ["+15595550133", "+15595550144", "me", "+15595550144"], "with the right senders")
expect(texts[0]["body"] as? String == "We have the SNOWMAN! " + String(repeating: "ha", count: 80), "reads long archived text")
expect(texts[2]["body"] as? String == "who wants their snowman back", "joins a photo with the words sent after it")
expect(log.filter { $0[0] as? String == "file" }.allSatisfy { $0[3] as? Bool == false }, "no photo carries hidden details")
print(bad == 0 ? "All good" : "\(bad) failed"); exit(bad == 0 ? 0 : 1)
