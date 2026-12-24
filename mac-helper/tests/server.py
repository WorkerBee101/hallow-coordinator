"""A pretend Supabase: enough to check what the helper sends. Tokens expire at once, so refreshing is tested too."""
import json, sys, time
from http.server import BaseHTTPRequestHandler, HTTPServer
log = open(sys.argv[1], 'w'); state = {'n': 0, 'connected': False, 'seen': set(), 'files': set(), 'fail': 1}


class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self): self.out({})
    def out(self, o, code=200):
        b = json.dumps(o).encode(); self.send_response(code); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def tokens(self):
        state['n'] += 1; n = state['n']
        self.out({'access_token': f'a{n}', 'refresh_token': f'r{n}', 'expires_in': 60, 'user': {'id': 'HELPER'}})
    def do_POST(self):
        body = self.rfile.read(int(self.headers['Content-Length'])); p = self.path
        if p == '/auth/v1/signup': return self.tokens()
        if p.startswith('/auth/v1/token'):
            return self.tokens() if json.loads(body)['refresh_token'] == f"r{state['n']}" else self.out({'msg': 'Already Used'}, 400)
        if self.headers['Authorization'] != f"Bearer a{state['n']}": return self.out({'message': 'bad token'}, 401)
        if p.startswith('/storage/'):
            log.write(json.dumps(['file', p, len(body), b'Exif' in body]) + '\n'); log.flush()
            if p in state['files']: return self.out({'statusCode': '409', 'error': 'Duplicate', 'message': 'The resource already exists'}, 400)
            state['files'].add(p); return self.out({})
        a = json.loads(body)
        if p.endswith('text_connect'):
            if a['code'] != 'GOOD': return self.out({'message': 'That code is not right, or it has expired'}, 400)
            state['connected'] = True
        if p.endswith('text_in'):
            if state['fail']: state['fail'] = 0; return self.out({'message': 'try again'}, 500)   # the first try fails after its photo is up
            log.write(json.dumps(['text', a]) + '\n'); log.flush()
            r = 'duplicate' if a['guid'] in state['seen'] else 'posted'; state['seen'].add(a['guid']); return self.out(r)
        self.out({'connected': state['connected'], 'title': 'Test', 'starts_at': time.time() - 20 * 86400, 'ends_at': time.time() + 86400})


HTTPServer(('127.0.0.1', 8799), H).serve_forever()
