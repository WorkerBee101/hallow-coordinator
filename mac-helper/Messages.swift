// Reads one group thread from the Messages app's own database, read-only, and picks out the snowman photos.
import Foundation
import ImageIO
import SQLite3
import UniformTypeIdentifiers

struct Problem: LocalizedError { let text: String; init(_ t: String) { text = t }; var errorDescription: String? { text } }

struct GroupThread { let guids: [String]; let name: String; let people: [String]; let lastMessage: Date? }
struct SnowmanText { let guid: String; let sender: String; let body: String; let sent: Date; let photo: String }

/// One message as read from the database. sender is "me" for the Mac's owner.
struct RawMessage { let guid: String; let sender: String; let body: String; let sent: Date; let photo: String? }

func mentionsSnowman(_ s: String) -> Bool {
    s.range(of: "snow[ -]?m[ae]n", options: [.regularExpression, .caseInsensitive]) != nil || s.contains("⛄") || s.contains("☃")
}

/// A snowman text is a photo that says "snowman". People often send the photo first and the words after (or the reverse),
/// so a photo with no words of its own also counts when the same person says "snowman" within three minutes.
func pickSnowmanTexts(_ all: [RawMessage]) -> [SnowmanText] {
    var body: [String: String] = [:]
    for m in all where m.photo != nil && mentionsSnowman(m.body) { body[m.guid] = m.body }
    for t in all where t.photo == nil && mentionsSnowman(t.body) {
        let near = all.filter { $0.photo != nil && $0.body.isEmpty && $0.sender == t.sender && abs($0.sent.timeIntervalSince(t.sent)) <= 180 }
        if let p = near.min(by: { abs($0.sent.timeIntervalSince(t.sent)) < abs($1.sent.timeIntervalSince(t.sent)) }), body[p.guid] == nil { body[p.guid] = t.body }
    }
    return all.compactMap { m in
        guard let b = body[m.guid], let p = m.photo else { return nil }
        return SnowmanText(guid: m.guid, sender: m.sender, body: b, sent: m.sent, photo: p)
    }
}

/// Newer messages keep their words only in `attributedBody`, an archived string: the text follows the class name
/// "NSString" and a "+", with a one-byte length, or 0x81 + two bytes, or 0x82 + four bytes.
func textFromArchive(_ d: [UInt8]) -> String {
    let mark = Array("NSString".utf8)
    guard d.count > mark.count, let at = (0...(d.count - mark.count)).first(where: { Array(d[$0..<($0 + mark.count)]) == mark }) else { return "" }
    guard var i = d[(at + mark.count)...].prefix(12).firstIndex(of: 0x2B) else { return "" }
    i += 1
    guard i < d.count else { return "" }
    var n = Int(d[i]); i += 1
    let extra = n == 0x81 ? 2 : n == 0x82 ? 4 : 0
    if extra > 0 {
        guard i + extra <= d.count else { return "" }
        n = (0..<extra).reduce(0) { $0 | Int(d[i + $1]) << (8 * $1) }; i += extra
    }
    guard n > 0, i + n <= d.count else { return "" }
    return String(decoding: d[i..<(i + n)], as: UTF8.self)
}
/// U+FFFC marks where a photo sits inside a message.
func tidy(_ s: String) -> String { s.replacingOccurrences(of: "\u{FFFC}", with: "").trimmingCharacters(in: .whitespacesAndNewlines) }

final class MessagesDB {
    static let standardPath = NSHomeDirectory() + "/Library/Messages/chat.db"
    private var db: OpaquePointer?

    init(path: String = MessagesDB.standardPath) throws {
        guard sqlite3_open_v2(path, &db, SQLITE_OPEN_READONLY, nil) == SQLITE_OK,
              sqlite3_exec(db, "SELECT 1 FROM chat LIMIT 1", nil, nil, nil) == SQLITE_OK else {
            sqlite3_close(db)
            throw Problem("Can't read Messages yet")
        }
        sqlite3_busy_timeout(db, 3000)
    }
    deinit { sqlite3_close(db) }

    private func rows(_ sql: String, _ args: [Any] = [], _ each: (OpaquePointer) -> Void) throws {
        var st: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &st, nil) == SQLITE_OK, let s = st else { throw Problem("Messages: " + String(cString: sqlite3_errmsg(db))) }
        defer { sqlite3_finalize(s) }
        let copy = unsafeBitCast(-1, to: sqlite3_destructor_type.self)
        for (i, a) in args.enumerated() {
            if let n = a as? Int64 { sqlite3_bind_int64(s, Int32(i + 1), n) } else { sqlite3_bind_text(s, Int32(i + 1), "\(a)", -1, copy) }
        }
        while true {
            let r = sqlite3_step(s)
            if r == SQLITE_ROW { each(s) } else if r == SQLITE_DONE { return } else { throw Problem("Messages: " + String(cString: sqlite3_errmsg(db))) }
        }
    }
    private func str(_ s: OpaquePointer, _ i: Int32) -> String { sqlite3_column_text(s, i).map { String(cString: $0) } ?? "" }

    // Times are nanoseconds since 2001.
    private static func stamp(_ d: Date) -> Int64 { Int64(d.timeIntervalSinceReferenceDate * 1e9) }
    private static func date(_ n: Int64) -> Date { Date(timeIntervalSinceReferenceDate: Double(n) / 1e9) }

    /// Group threads, newest first: names, members and dates only, no messages. Messages can keep one thread as several
    /// rows (iMessage and SMS), so rows with the same name and people are treated as one.
    func groups() throws -> [GroupThread] {
        var found: [String: GroupThread] = [:]
        try rows("""
            SELECT c.guid, c.display_name,
              (SELECT group_concat(id, char(10)) FROM (SELECT DISTINCT h.id FROM chat_handle_join j JOIN handle h ON h.ROWID = j.handle_id WHERE j.chat_id = c.ROWID ORDER BY h.id)),
              (SELECT max(m.date) FROM chat_message_join j JOIN message m ON m.ROWID = j.message_id WHERE j.chat_id = c.ROWID)
            FROM chat c WHERE c.style = 43
            """) { s in
            let guid = str(s, 0), name = str(s, 1), people = str(s, 2).split(separator: "\n").map(String.init), last = sqlite3_column_int64(s, 3)
            let key = name + "\u{0}" + people.joined(separator: "\n"), old = found[key]
            let newest = [old?.lastMessage, last > 0 ? Self.date(last) : nil].compactMap { $0 }.max()
            found[key] = GroupThread(guids: (old?.guids ?? []) + [guid], name: name, people: people, lastMessage: newest)
        }
        return found.values.sorted { ($0.lastMessage ?? .distantPast) > ($1.lastMessage ?? .distantPast) }
    }

    /// Messages in the chosen thread only.
    func messages(in guids: [String], from: Date, to: Date) throws -> [RawMessage] {
        guard !guids.isEmpty else { return [] }
        var out: [RawMessage] = [], seen = Set<String>()
        let marks = guids.map { _ in "?" }.joined(separator: ",")
        try rows("""
            SELECT m.guid, m.is_from_me, h.id, m.text, m.attributedBody, m.date,
              (SELECT a.filename FROM message_attachment_join j JOIN attachment a ON a.ROWID = j.attachment_id
               WHERE j.message_id = m.ROWID AND a.mime_type LIKE 'image/%' AND a.mime_type <> 'image/gif' AND coalesce(a.is_sticker, 0) = 0
               ORDER BY a.ROWID LIMIT 1)
            FROM message m JOIN chat_message_join cj ON cj.message_id = m.ROWID JOIN chat c ON c.ROWID = cj.chat_id LEFT JOIN handle h ON h.ROWID = m.handle_id
            WHERE c.guid IN (\(marks)) AND m.date >= ? AND m.date < ? AND coalesce(m.associated_message_type, 0) = 0 AND coalesce(m.item_type, 0) = 0
            ORDER BY m.date
            """, guids + [Self.stamp(from), Self.stamp(to)] as [Any]) { s in
            let guid = str(s, 0), sender = sqlite3_column_int(s, 1) == 1 ? "me" : str(s, 2)
            guard !sender.isEmpty, seen.insert(guid).inserted else { return }
            var body = tidy(str(s, 3))
            if body.isEmpty, let p = sqlite3_column_blob(s, 4) {
                body = tidy(textFromArchive([UInt8](Data(bytes: p, count: Int(sqlite3_column_bytes(s, 4))))))
            }
            let file = str(s, 6)
            out.append(RawMessage(guid: guid, sender: sender, body: body, sent: Self.date(sqlite3_column_int64(s, 5)),
                                  photo: file.isEmpty ? nil : (file as NSString).expandingTildeInPath))
        }
        return out
    }
}

/// Shrinks a photo and saves it as a plain JPEG. Only the picture is copied, so the hidden location and camera details are left out.
func cleanJPEG(_ path: String, max: Int = 1600) throws -> Data {
    let opts = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: max] as CFDictionary
    let out = NSMutableData()
    guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil), let img = CGImageSourceCreateThumbnailAtIndex(src, 0, opts),
          let dst = CGImageDestinationCreateWithData(out, UTType.jpeg.identifier as CFString, 1, nil) else { throw Problem("Couldn't open a photo") }
    CGImageDestinationAddImage(dst, img, [kCGImageDestinationLossyCompressionQuality: 0.82, kCGImageDestinationOptimizeColorForSharing: true] as CFDictionary)
    guard CGImageDestinationFinalize(dst) else { throw Problem("Couldn't save a photo") }
    return out as Data
}
