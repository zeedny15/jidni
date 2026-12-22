"""Mengolah cache/ menjadi src/data/kampus.json (satuan meter; x = timur, y = utara, asal = LON0/LAT0).

Aturan: tidak ada bentuk yang dikarang. Setiap gedung menyimpan asal tapak, asal tinggi, dan status foto.
"""
import collections, json, math, os, warnings
import numpy as np, pyarrow.parquet as pq
import rasterio.features as rf
from affine import Affine
from shapely import wkb, contains_xy, transform
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box, shape
from shapely.ops import unary_union
from shapely.prepared import prep
warnings.filterwarnings('ignore')
SINI = os.path.dirname(os.path.abspath(__file__)); C = f'{SINI}/cache'
LON0, LAT0, KX, KY = 112.7886, -7.3337, 111320*math.cos(math.radians(-7.3337)), 110574
lokal = lambda g: transform(g, lambda a: np.column_stack([(a[:, 0]-LON0)*KX, (a[:, 1]-LAT0)*KY]))
baca = lambda n: [(r, lokal(wkb.loads(r['geometry']))) for r in pq.read_table(f'{C}/{n}.parquet').to_pylist()]
nama = lambda r: (r.get('names') or {}).get('primary')
bulat = lambda c: [[round(float(x), 2), round(float(y), 2)] for x, y in c]
cincin = lambda g: bulat(list(g.exterior.coords)[:-1])
AREA = box(-400, -260, 440, 300)          # wilayah yang ikut dibangun di sekitar kampus

lahan, infra, air = baca('base_land_use'), baca('base_infrastructure'), baca('base_water')
batas = [g for r, g in lahan if r['class'] == 'university' and 'Veteran' in (nama(r) or '')][0]
dalam = prep(batas.buffer(2))

# ---------- raster ----------
def raster(n):
    d = np.load(f'{C}/{n}.npz'); ox, oy = d['off']; r = float(d['res'])
    return d, Affine(r, 0, float(ox), 0, -r, float(oy)), r
T, At, rt = raster('tinggi'); S, As, rs = raster('satelit'); K, Ak, rk = raster('kanopi')
def nilai(a, A, g):
    m = rf.geometry_mask([g], a.shape, A, invert=True); return a[m]
def ambil(a, A, x, y):
    c, r = ~A * (x, y); r, c = int(r), int(c)
    return a[r, c] if 0 <= r < a.shape[0] and 0 <= c < a.shape[1] else 0

# ---------- lapangan upacara (plaza) di depan Menara Wimaya ----------
# Kerangka lokal menara: X ke kanan (barat) bila menghadap menara, z keluar (utara). Ukuran dari foto IMG_4341, IMG_4335, IMG_4365.
O, W, N = np.array([109.2, -74.1]), np.array([-.9928, .1195]), np.array([.1195, .9928])
rangka = lambda pts: Polygon([tuple(O + x*W + z*N) for x, z in pts])
plaza = rangka([(-58, 6), (44, 6), (44, 69), (-58, 69)]); pulau = rangka([(-49, 13.5), (32, 13.5), (32, 60), (-49, 60)])
# ---------- gedung ----------
# Tapak lama yang sudah dibongkar / keliru: dicek terhadap citra satelit 2026 dan video IMG_4365.
DIBONGKAR = [(79, -3), (102, -7), (150, -10), (162, -63), (161, 82), (49, -7), (56, 2), (139, -52)]
# Gedung khusus yang dimodelkan dari foto/video pengguna.
KHUSUS = {'menara': (107, -92, 'Menara Wimaya I & II', 12, 'ada'), 'rektorat': (153, 33, 'Rektorat', 2, 'ada'),
          'giriloka': (-161, 74, 'Giri Loka', 2, 'ada'), 'giriyasa': (-125, -12, 'Giri Yasa', 3, 'ada'),
          'girireka': (-27, 0, 'Giri Reka (Fakultas Teknik & Sains)', 4, 'ada'),
          'feb': (18, 75, 'Fakultas Ekonomi dan Bisnis', 3, 'sebagian'), 'putih': (95, 32, None, 7, 'sebagian'),
          'techno': (-84, -143, 'Techno Park', 3, 'sebagian')}
NAMA = {(-39, -93): 'Giri Santika (Fakultas Ilmu Komputer)', (291, 22): 'FISIP A', (53, -148): 'FISIP B'}
luar_id, gedung = 0, []
t23, t21, ada23 = T['t2023'], T['t2021'], T['p2023']
for r, g in baca('buildings_building'):
    if g.geom_type == 'MultiPolygon': g = max(g.geoms, key=lambda p: p.area)
    c = g.centroid
    if not AREA.contains(c) or g.area < 12: continue
    di = dalam.contains(c)
    if di and any(math.hypot(c.x-x, c.y-y) < 6 for x, y in DIBONGKAR): continue
    v = nilai(t23, At, g.buffer(-1) if g.area > 60 else g); v = v[v > 1.5]
    h, sumber = (float(np.percentile(v, 70)), 'raster2023') if len(v) > 8 else (3.5, 'perkiraan')
    e = dict(poly=g, tinggi=round(max(2.8, h), 1), sumberTinggi=sumber, dalam=di, foto='belum' if di else 'luar',
             nama=nama(r), kelas=r.get('class') or r.get('subtype'), lantai=r.get('num_floors'),
             tapak='OpenStreetMap' if any(s['dataset'] == 'OpenStreetMap' for s in r['sources']) else r['sources'][0]['dataset'])
    if di:
        for k, (x, y, n, l, f) in KHUSUS.items():
            if math.hypot(c.x-x, c.y-y) < 5 and g.area > 800: e.update(khusus=k, nama=n, lantai=l, foto=f)
        for (x, y), n in NAMA.items():
            if math.hypot(c.x-x, c.y-y) < 5: e['nama'] = n
    gedung.append(e)

# Dua gedung tinggi yang belum ada di OSM: tapaknya diambil dari raster tinggi 2023 (ambang 20 m).
def dari_raster(kotak, susut, ambang=20):   # susut = koreksi pinggir raster yang melebar (resolusi asli 4 m)
    m = ((t23 > ambang) & rf.geometry_mask([kotak], t23.shape, At, invert=True)).astype('uint8')
    p = [shape(s) for s, v in rf.shapes(m, mask=m > 0, transform=At)]
    p = max(p, key=lambda q: q.area).buffer(-1.5).buffer(1.5); p = max(p.geoms, key=lambda q: q.area) if p.geom_type == 'MultiPolygon' else p
    return p.minimum_rotated_rectangle.buffer(-susut, join_style=2), float(np.percentile(nilai(t23, At, p), 95))
for k, kotak, n, l, susut in [('gkb', box(-34, 33, 13, 80), 'Gedung Kuliah Bersama (GKB)', 10, 2.6), ('riset', box(5, -44, 42, 12), 'Research Center', 7, 1.4)]:
    p, h = dari_raster(kotak, susut)
    gedung = [e for e in gedung if not (e['dalam'] and 'khusus' not in e and p.buffer(3).contains(e['poly'].centroid))]
    gedung.append(dict(poly=p, tinggi=round(h, 1), sumberTinggi='raster2023+foto', dalam=True, foto='ada', nama=n, kelas='university', lantai=l,
                       tapak='raster tinggi 2023', khusus=k)); print(k, 'luas', round(p.area), 'puncak raster', round(h, 1), cincin(p))
for e in gedung:
    if e.get('khusus') == 'gkb': e.update(poly=Polygon([(-10+x*.9925+y*.1219, 56.5-x*.1219+y*.9925) for x, y in [(-17, -19), (17, -19), (17, 19), (-17, 19)]]), tinggi=52.6, sumberTinggi='foto')
    if e.get('khusus') == 'riset': e.update(tinggi=40.4, sumberTinggi='foto')
    if e.get('khusus') == 'menara': e['tinggi'], e['sumberTinggi'] = 61.5, 'fotogrametri'
    if e['dalam'] and math.hypot(e['poly'].centroid.x-50, e['poly'].centroid.y+49) < 5: e.update(foto='sebagian', nama='Bangunan belum selesai', ket='terlihat sebagian di video IMG_4365')
    if e.get('khusus') == 'giriyasa': e['ket'] = 'dulu FTSP, kini Fakultas Arsitektur dan Desain'

gedung = [e for e in gedung if 'khusus' in e or not plaza.buffer(1).contains(e['poly'].centroid)]   # plaza kosong di foto 2026
# raster tinggi 4 m menara "bocor" ke bangunan kecil di sebelahnya: pakai tinggi satu lantai saja
for e in gedung:
    if e['dalam'] and 'khusus' not in e and e['poly'].area < 100 and any(m['tinggi'] > 35 and m['poly'].distance(e['poly']) < 12 for m in gedung):
        e.update(tinggi=3.5, sumberTinggi='perkiraan')
# buang tapak yang bertumpuk (duplikat Google/Microsoft di atas tapak OSM)
gedung.sort(key=lambda e: (0 if 'khusus' in e else 1 if e['tapak'] == 'OpenStreetMap' else 2, -e['poly'].area)); simpan = []
for e in gedung:
    if all(e['poly'].intersection(s['poly']).area < .3*min(e['poly'].area, s['poly'].area) for s in simpan if s['poly'].intersects(e['poly'])): simpan.append(e)
gedung = simpan
rgb = S['rgb']; ndvi = S['ndvi']
for e in gedung:                              # warna atap terukur dari satelit (10 m/piksel → hanya andal untuk gedung besar)
    if e['poly'].area > 350:
        g = e['poly'].buffer(-4); g = g if not g.is_empty else e['poly']
        v = [rgb[i][rf.geometry_mask([g], rgb.shape[1:], As, invert=True, all_touched=True)] for i in range(3)]
        if len(v[0]): e['atap'] = [int(np.median(q)) for q in v]

# ---------- jalan ----------
LEBAR = {'tertiary': 7, 'residential': 5, 'service': 5.5, 'path': 2, 'footway': 2}
jalan = []
for r, g in baca('transportation_segment'):
    if r['subtype'] != 'road' or not g.intersects(AREA): continue
    w = LEBAR.get(r['class'], 4)
    if r.get('subclass') == 'driveway': w = 4
    if r['class'] == 'tertiary' and r.get('width_rules'): w = max(6.5, r['width_rules'][0]['value']*2)
    g = g.intersection(AREA)
    for l in ([g] if g.geom_type == 'LineString' else [q for q in getattr(g, 'geoms', []) if q.geom_type == 'LineString']):
        if l.length < 1: continue
        if dalam.contains(l.interpolate(.5, normalized=True)):   # potong jalur yang menembus gedung baru
            l = l.difference(unary_union([e['poly'].buffer(1) for e in gedung if 'khusus' in e] + [plaza]))
        for q in ([l] if l.geom_type == 'LineString' else l.geoms):
            if q.length > 3: jalan.append(dict(kelas=r['class'], nama=nama(r), lebar=w, titik=bulat(q.coords)))
# lebar jalan utama kampus diperkirakan dari video IMG_4538, IMG_4539, IMG_4541 (peta tidak mencantumkan lebar)
for j in jalan:
    u = [tuple(round(v) for v in j['titik'][k]) for k in (0, -1)]
    if u == [(-58, 33), (-45, 117)]: j['lebar'] = 11
    if u in ([(-60, 17), (-80, -122)], [(-58, 33), (-60, 17)]): j['lebar'] = 8.5
aspal = unary_union([LineString(j['titik']).buffer(j['lebar']/2) for j in jalan])

poligon = lambda sumber, *kls: [cincin(q) for r, g in sumber if r['class'] in kls and g.intersects(AREA) for q in ([g] if g.geom_type == 'Polygon' else g.geoms if g.geom_type == 'MultiPolygon' else [])]
sungai = []
for r, g in air:
    q = g.intersection(AREA.buffer(60))
    if q.is_empty or r['subtype'] in ('pond', 'human_made'): continue
    print('air', r['subtype'], r['class'], q.geom_type, nama(r), round(q.length))
    for l in ([q] if q.geom_type in ('LineString', 'Polygon') else getattr(q, 'geoms', [])):
        sungai.append(dict(kelas=r['class'], nama=nama(r), titik=cincin(l) if l.geom_type == 'Polygon' else bulat(l.coords), isi=l.geom_type == 'Polygon'))
tepi = batas.exterior
titik = lambda *k: [dict(x=round(g.x, 1), y=round(g.y, 1), nama=nama(r), **({'kampus': True} if tepi.distance(g) < 14 and g.y > 50 else {})) for r, g in infra if r['class'] in k and g.geom_type == 'Point' and AREA.contains(g)]
parkir = poligon(infra, 'parking', 'motorcycle_parking')

# ---------- rumput vs perkerasan (NDVI 2026, dihaluskan) ----------
xs, ys = np.arange(-400, 440, 2.), np.arange(300, -260, -2.)
from scipy.ndimage import gaussian_filter, map_coordinates, maximum_filter
gx, gy = np.meshgrid(xs, ys); inv = ~As
nd = gaussian_filter(map_coordinates(ndvi, [(gy-As.f)/As.e-.5, (gx-As.c)/As.a-.5], order=1, mode='nearest'), 1.5)
padat = unary_union([e['poly'].buffer(1.2) for e in gedung]); keras = unary_union([aspal.buffer(.4), plaza] + [Polygon(p) for p in parkir])
hijau = []
for s, v in rf.shapes((nd > .33).astype('uint8'), transform=Affine(2, 0, -400, 0, -2, 300)):
    if v: hijau.append(shape(s))
lapangan = [cincin(g) for r, g in lahan if r['class'] == 'pitch' and g.intersects(AREA)]
hijau = unary_union(hijau).buffer(2).simplify(1.5).buffer(-2)
taman = unary_union([g for r, g in lahan if r['class'] == 'park' and g.intersects(AREA)])
hijau = unary_union([hijau, taman]).difference(unary_union([padat, keras] + [Polygon(p).buffer(1) for p in lapangan])).buffer(-.6).buffer(.6).simplify(.4)
hijau = [g for g in (hijau.geoms if hijau.geom_type == 'MultiPolygon' else [hijau]) if g.area > 15]

# ---------- pohon (puncak kanopi 1 m, disaring kehijauan 2026) ----------
ka = gaussian_filter(np.squeeze(K['a']).astype(float), .7); puncak = (ka == maximum_filter(ka, 5)) & (ka > 2.6)
tolak = prep(unary_union([padat, aspal.buffer(-.8)] + [Polygon(p) for p in lapangan]))
# lapangan baru: pohon lama di dalam plaza sudah tidak ada (video IMG_4365)
pohon = []
for r, c in zip(*np.nonzero(puncak)):
    x, y = Ak*(c+.5, r+.5)
    if not AREA.contains(Point(x, y)) or tolak.contains(Point(x, y)) or ambil(ndvi, As, x, y) < .2 or plaza.contains(Point(x, y)): continue
    pohon.append([round(x, 1), round(y, 1), round(float(np.clip(ka[r, c]*1.15, 3, 17)), 1)])
print('pohon dalam kampus', sum(dalam.contains(Point(p[0], p[1])) for p in pohon), 'total', len(pohon))

keluar = dict(asal=[LON0, LAT0], batas=cincin(batas), area=list(AREA.bounds), jalan=jalan, sungai=sungai, kolam=poligon(air, 'pond'), renang=poligon(air, 'swimming_pool'),
              lapangan=lapangan, taman=[cincin(g) for r, g in lahan if r['class'] == 'park' and g.intersects(AREA)], parkir=parkir, plaza=cincin(plaza), pulau=cincin(pulau), jembatan=[bulat(g.coords) for r, g in infra if r['class'] == 'bridge' and g.intersects(AREA)],
              hijau=[dict(luar=cincin(g), lubang=[bulat(list(i.coords)[:-1]) for i in g.interiors if Polygon(i).area > 6]) for g in hijau],
              gerbang=titik('gate', 'lift_gate'), halte=titik('bus_stop'), pohon=pohon, gedung=[])
gedung.sort(key=lambda e: (not e['dalam'], -e['poly'].area))
for i, e in enumerate(gedung):
    p = e.pop('poly'); s = p.simplify(.25 if e['dalam'] else .8)
    q = dict(id=i, **{k: v for k, v in e.items() if v is not None and v is not False}, titik=cincin(s), luas=round(p.area))
    l = [bulat(list(h.coords)[:-1]) for h in s.interiors if Polygon(h).area > 8]
    if l: q['lubang'] = l
    keluar['gedung'].append(q)
os.makedirs(f'{SINI}/../../src/data', exist_ok=True); f = f'{SINI}/../../src/data/kampus.json'
json.dump(keluar, open(f, 'w'), ensure_ascii=False, separators=(',', ':')); print(os.path.getsize(f)//1024, 'KB')
d = [g for g in keluar['gedung'] if g.get('dalam')]
print('gedung dalam', len(d), 'luar', len(keluar['gedung'])-len(d), collections.Counter(g['foto'] for g in d)); print('hijau', len(hijau), 'jalan', len(jalan), 'sungai', len(sungai))
for g in d[:45]: print(g['id'], g.get('nama'), g.get('khusus'), g['luas'], g['tinggi'], g.get('atap'), [round(v) for v in np.mean(g['titik'], 0)], g['tapak'][:8])
