"""Build the app.
  python3 src/build.py web            -> web/index.html  (hosted version: loads config.js + Supabase, real sign-in)
  python3 src/build.py demo OUT.html  -> one file with made-up neighbors, no database (for trying it out)
Map data (streets, houses, addresses) is src/geo.json, made by tools/make_geo.py from Overture Maps."""
import sys, os, json, re, hashlib, base64
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here)
mode = sys.argv[1]
t = open(f'{here}/app.html').read()
t = t.replace('/*__CSS__*/', open(f'{here}/app.css').read())
js = '\n'.join(open(f'{here}/{f}').read() for f in ['core.js', 'map.js', 'views.js', 'graph.js', 'chat.js', 'app.js'])
t = t.replace('/*__JS__*/', js.replace('</script', '<\\/script'))
t = t.replace('__GEO__', open(f'{here}/geo.json').read().replace('<', '\\u003c'))
if mode == 'web':
    # Security policy: only the app's own script (by fingerprint), config.js and the pinned libraries may run,
    # and the page may only talk to Supabase. A tampered library or injected script is refused by the browser.
    main = re.search(r'<script>\n(\{.*?\})\n</script>', t, re.S).group(1)
    h = base64.b64encode(hashlib.sha256(('\n' + main + '\n').encode()).digest()).decode()
    csp = ("default-src 'none'; script-src 'self' 'sha256-%s' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net; "
           "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; font-src https://fonts.gstatic.com; "
           "img-src 'self' data: blob: https://*.supabase.co https://tile.openstreetmap.org https://*.giphy.com; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.giphy.com; "
           "manifest-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'") % h
    t = t.replace('<!--__HEAD__-->', f'<meta http-equiv="Content-Security-Policy" content="{csp}">\n<meta name="referrer" content="no-referrer">\n<meta name="robots" content="noindex">\n<link rel="manifest" href="manifest.json">\n<meta name="theme-color" content="#120e18">\n<script src="config.js"></script>\n<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js" integrity="sha512-Cm7EUY8cPUoXrUvkSmA48Yc4Sj913kLnWeN5vdJVKEspy0BFOOKyEN4yIwqA3lKOf66BvcRl52dpIzNX7fOMRg==" crossorigin="anonymous" referrerpolicy="no-referrer"></script>')
    out = f'{root}/web/index.html'
else:
    t = t.replace('<!--__HEAD__-->', '')
    out = sys.argv[2]
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
open(out, 'w').write(t); print(out, len(t))
