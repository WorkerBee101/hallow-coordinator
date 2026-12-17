"""Rebuild src/geo.json (streets, every house, addresses, boundary) from Overture Maps open data.
   pip install pyarrow shapely
   python3 tools/make_geo.py            # uses the settings below
Change BBOX, BOUNDARY_ROADS and INSIDE to map a different neighborhood.
Data: Overture Maps (OpenStreetMap and others, ODbL). Reads only the parts of the files it needs."""
import json, os, sys, urllib.parse
import pyarrow.fs as fs, pyarrow.parquet as pq
from shapely import wkb
from shapely.geometry import shape, Point
from shapely.ops import unary_union, polygonize

RELEASE = '2026-11-18.0'
BBOX = (-119.786, 36.852, -119.759, 36.870)            # west, south, east, north: a bit bigger than the neighborhood
BOUNDARY_ROADS = {'East Shepherd Avenue', 'North Friant Road', 'East Audubon Drive', 'Clovis Trail'}
INSIDE = (-119.775, 36.863)                            # any point inside the neighborhood

px = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
kw = {}
if px:
    p = urllib.parse.urlparse(px); kw['proxy_options'] = {'scheme': p.scheme, 'host': p.hostname, 'port': p.port or 80}
s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', **kw)
X0, Y0, X1, Y1 = BBOX

def rows(theme, cols):
    base = f'overturemaps-us-west-2/release/{RELEASE}/{theme}'
    out = []
    for f in s3.get_file_info(fs.FileSelector(base, recursive=True)):
        if not f.path.endswith('.parquet'): continue
        pf = pq.ParquetFile(f.path, filesystem=s3); md = pf.metadata
        ix = {md.schema.column(i).path: i for i in range(md.num_columns)}
        st = lambda rg, n: rg.column(ix[n]).statistics
        groups = [g for g in range(md.num_row_groups) if (lambda rg: st(rg, 'bbox.xmin').min <= X1 and st(rg, 'bbox.xmax').max >= X0 and st(rg, 'bbox.ymin').min <= Y1 and st(rg, 'bbox.ymax').max >= Y0)(md.row_group(g))]
        if not groups: continue
        for r in pf.read_row_groups(groups, columns=['geometry', 'bbox'] + cols).to_pylist():
            b = r['bbox']
            if b['xmax'] < X0 or b['xmin'] > X1 or b['ymax'] < Y0 or b['ymin'] > Y1: continue
            r['geom'] = wkb.loads(r.pop('geometry')); out.append(r)
        print(theme, f.path.rsplit('/', 1)[1], len(out), file=sys.stderr)
    return out

R = rows('theme=transportation/type=segment', ['subtype', 'class', 'names'])
B = rows('theme=buildings/type=building', ['subtype'])
A = rows('theme=addresses/type=address', ['number', 'street'])
nm = lambda r: (r.get('names') or {}).get('primary') if isinstance(r.get('names'), dict) else None
lines = [r['geom'] for r in R if nm(r) in BOUNDARY_ROADS and r['geom'].geom_type == 'LineString']
hood = [p for p in polygonize(unary_union(lines)) if p.contains(Point(*INSIDE))][0].simplify(0.00003)
view = hood.buffer(0.0025)
rnd = lambda cs: [[round(x, 6), round(y, 6)] for x, y in cs]
inside, near = [], []
for b in B:
    g = b['geom'].simplify(0.000012)
    if not view.intersects(g): continue
    poly = g if g.geom_type == 'Polygon' else max(g.geoms, key=lambda x: x.area)
    (inside if hood.contains(g.centroid) else near).append(rnd(poly.exterior.coords)[:-1])
roads = []
for r in R:
    g = r['geom']
    if g.geom_type != 'LineString' or not view.intersects(g) or r['class'] in ('service', 'steps', 'track'): continue
    g = g.intersection(view.buffer(.001)).simplify(0.00001)
    if g.is_empty or g.geom_type != 'LineString': continue
    roads.append({'n': nm(r) or '', 'c': r['class'] if r['subtype'] == 'road' else 'rail', 'p': rnd(g.coords)})
addr, seen = [], set()
for a in sorted(A, key=lambda a: f"{a.get('number')} {a.get('street')}"):
    if a.get('number') and a.get('street') and hood.contains(a['geom']):
        t = f"{a['number']} {a['street'].title()}"
        if t not in seen: seen.add(t); addr.append([t, round(a['geom'].x, 6), round(a['geom'].y, 6)])
out = {'hood': rnd(hood.exterior.coords), 'houses': inside, 'near': near, 'roads': roads, 'addr': addr, 'src': f'Overture Maps {RELEASE} (OpenStreetMap and others, ODbL)'}
here = os.path.dirname(os.path.abspath(__file__))
json.dump(out, open(f'{here}/../src/geo.json', 'w'), separators=(',', ':'))
print(f'{len(inside)} houses, {len(addr)} addresses, {len(roads)} street pieces -> src/geo.json')
