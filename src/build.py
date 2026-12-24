"""Build the app.
  python3 src/build.py web            -> web/index.html  (hosted version: loads config.js + Supabase, real sign-in)
                                         and web/demo.html (made-up neighbors, no sign-in, never talks to Supabase)
  python3 src/build.py demo OUT.html  -> one file with made-up neighbors, no database (for trying it out)
Map data (streets, houses, addresses) is src/geo.json, made by tools/make_geo.py from Overture Maps."""
import sys, os, re, hashlib, base64
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here)
mode = sys.argv[1]
t = open(f'{here}/app.html').read()
t = t.replace('/*__CSS__*/', open(f'{here}/app.css').read())
js = '\n'.join(open(f'{here}/{f}').read() for f in ['core.js', 'map.js', 'views.js', 'graph.js', 'chat.js', 'snowman.js', 'app.js'])
t = t.replace('/*__JS__*/', js.replace('</script', '<\\/script'))
t = t.replace('__GEO__', open(f'{here}/geo.json').read().replace('<', '\\u003c'))


def script_hash(page):
    main = re.search(r'<script>\n(\{.*?\})\n</script>', page, re.S).group(1)
    return base64.b64encode(hashlib.sha256(('\n' + main + '\n').encode()).digest()).decode()


def write(out, page):
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    open(out, 'w').write(page); print(out, len(page))


if mode == 'web':
    # Security policy: only the app's own script (by fingerprint), config.js and the pinned libraries may run,
    # and the page may only talk to Supabase. A tampered library or injected script is refused by the browser.
    h = script_hash(t)
    csp = ("default-src 'none'; script-src 'self' 'sha256-%s' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net; "
           "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; font-src https://fonts.gstatic.com; "
           "img-src 'self' data: blob: https://*.supabase.co https://tile.openstreetmap.org https://*.giphy.com; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.giphy.com; "
           "manifest-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'") % h
    write(f'{root}/web/index.html', t.replace('<!--__HEAD__-->', f'<meta http-equiv="Content-Security-Policy" content="{csp}">\n<meta name="referrer" content="no-referrer">\n<meta name="robots" content="noindex">\n<link rel="manifest" href="manifest.json">\n<meta name="theme-color" content="#120e18">\n<script src="config.js"></script>\n<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js" integrity="sha512-Cm7EUY8cPUoXrUvkSmA48Yc4Sj913kLnWeN5vdJVKEspy0BFOOKyEN4yIwqA3lKOf66BvcRl52dpIzNX7fOMRg==" crossorigin="anonymous" referrerpolicy="no-referrer"></script>'))
    # Demo page: no config.js and no Supabase library, and connect-src 'none', so it cannot reach the real data.
    dcsp = ("default-src 'none'; script-src 'sha256-%s' https://cdnjs.cloudflare.com; "
            "style-src 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; font-src https://fonts.gstatic.com; "
            "img-src 'self' data: blob:; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'") % h
    write(f'{root}/web/demo.html', t.replace('<!--__HEAD__-->', f'<meta http-equiv="Content-Security-Policy" content="{dcsp}">\n<meta name="referrer" content="no-referrer">\n<meta name="robots" content="noindex">\n<meta name="theme-color" content="#120e18">'))
else:
    write(sys.argv[2], t.replace('<!--__HEAD__-->', ''))
