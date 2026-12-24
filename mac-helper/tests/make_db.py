"""Makes a pretend Messages database and photos. Every name and number here is made up."""
import os, sqlite3, struct, subprocess, sys, time
out = os.path.abspath(sys.argv[1])
db_path = f'{out}/chat.db'
if os.path.exists(db_path): os.remove(db_path)
db = sqlite3.connect(db_path)
db.executescript('''
create table chat(ROWID integer primary key, guid text, style int, display_name text);
create table handle(ROWID integer primary key, id text);
create table chat_handle_join(chat_id int, handle_id int);
create table message(ROWID integer primary key, guid text, text text, attributedBody blob, date int, is_from_me int, handle_id int, associated_message_type int default 0, item_type int default 0);
create table chat_message_join(chat_id int, message_id int);
create table attachment(ROWID integer primary key, filename text, mime_type text, is_sticker int default 0);
create table message_attachment_join(message_id int, attachment_id int);
insert into chat values(1,'iMessage;+;hood',43,'The Hood'),(2,'SMS;+;hood',43,'The Hood'),(3,'iMessage;+;other',43,''),(4,'iMessage;-;one',45,'');
insert into handle values(1,'+15595550133'),(2,'+15595550144'),(3,'pat@example.com');
insert into chat_handle_join values(1,1),(1,2),(2,2),(2,1),(3,3),(3,1),(4,3);
''')


def archived(s):  # the way newer macOS stores a message's words
    b = s.encode(); n = bytes([len(b)]) if len(b) < 0x81 else b'\x81' + struct.pack('<H', len(b))
    return b'\x04\x0bstreamtyped\x81\xe8\x03\x84\x01@\x84\x84\x84\x12NSAttributedString\x00\x84\x84\x08NSObject\x00\x85\x92\x84\x84\x84\x08NSString\x01\x94\x84\x01+' + n + b + b'\x86\x84\x02iI'


def photo(name, w=2400, h=1800):  # a real JPEG with a GPS tag and a "turn me sideways" flag
    ppm = f'{out}/{name}.ppm'; jpg = f'{out}/{name}.jpg'
    open(ppm, 'wb').write(b'P6\n%d %d\n255\n' % (w, h) + (b'\xff\x00\x00' * (w // 2) + b'\x00\x00\xff' * (w - w // 2)) * h)
    subprocess.run(['sips', '-s', 'format', 'jpeg', ppm, '--out', jpg], check=True, capture_output=True)
    ifd = lambda entries, at: struct.pack('>H', len(entries)) + b''.join(entries) + b'\0\0\0\0'
    e = lambda tag, typ, n, v: struct.pack('>HHI', tag, typ, n) + v
    tiff = b'MM\0*\0\0\0\x08' + ifd([e(0x112, 3, 1, b'\0\x06\0\0'), e(0x8825, 4, 1, struct.pack('>I', 38))], 8)
    lat = struct.pack('>6I', 36, 1, 51, 1, 0, 1)
    tiff += ifd([e(1, 2, 2, b'N\0\0\0'), e(2, 5, 3, struct.pack('>I', 38 + 2 + 24 + 4))], 38) + lat
    app1 = b'Exif\0\0' + tiff
    j = open(jpg, 'rb').read()
    open(jpg, 'wb').write(j[:2] + b'\xff\xe1' + struct.pack('>H', len(app1) + 2) + app1 + j[2:])
    return jpg


P = photo('snowman')
now = time.time(); n = 0


def msg(ago_min, chat, who, text=None, pic=None, arch=True, mime='image/jpeg', **kw):
    global n; n += 1
    words = (('\ufffc' if pic else '') + (text or '')) or None
    db.execute('insert into message values(?,?,?,?,?,?,?,?,?)', (n, f'M{n}', None if arch else words, archived(words) if arch and words else None,
               int((now - ago_min * 60 - 978307200) * 1e9), int(who == 0), who, kw.get('assoc', 0), 0))
    db.execute('insert into chat_message_join values(?,?)', (chat, n))
    if pic:
        db.execute('insert into attachment values(?,?,?,0)', (n, pic, mime)); db.execute('insert into message_attachment_join values(?,?)', (n, n))


D = 24 * 60
msg(30 * D, 1, 1, 'Snowman from last year', P)              # M1 before the game
msg(5 * D, 1, 1, 'We have the SNOWMAN! ' + 'ha' * 80, P)    # M2 yes, long text
msg(4 * D, 2, 2, 'snow man is ours', P, arch=False)         # M3 yes, from the SMS half of the thread
msg(3 * D, 1, 0, None, P)                                   # M4 yes, my own photo with no words...
msg(3 * D - 1, 1, 0, 'who wants their snowman back')        # M5 ...and the words a minute later
msg(2 * D, 1, 1, 'look at my dog', P)                       # M6 no
msg(2 * D - 1, 1, 2, 'that is no snowman')                  # M7 no, words from someone else
msg(1 * D, 3, 1, 'Private: snowman', P)                     # M8 no, another thread
msg(600, 1, 2, 'Where did the snowman go?')                 # M9 no photo
msg(500, 1, 2, 'Loved the snowman', P, assoc=2000)          # M10 a reaction
msg(400, 1, 2, 'snowman!', f'{out}/not-here-yet.jpg')       # M11 still downloading
msg(300, 1, 2, 'snowman gif', P, mime='image/gif')          # M12 no
msg(5, 1, 2, '⛄', P)                                       # M13 yes
db.commit()
