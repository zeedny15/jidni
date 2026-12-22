"""Mengunduh data peta mentah area kampus UPN "Veteran" Jawa Timur ke folder cache/.

Sumber (semua data terbuka, tanpa kunci API):
  - Overture Maps  : tapak gedung, jalan, guna lahan, air, gerbang (isinya OpenStreetMap + pelengkap)
  - Google Open Buildings 2.5D Temporal : tinggi gedung terukur 2018/2021/2023
  - Sentinel-2 L2A : citra satelit musim kemarau 2026 (warna atap, kehijauan)
  - Meta/WRI Canopy Height : tinggi kanopi pohon ~1 m

Pakai:  pip install pyarrow shapely numpy rasterio pyproj && python ambil_data.py
"""
import math, os, sys, time
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse
import numpy as np, pyarrow as pa, pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq
import rasterio
from pyproj import Transformer
from rasterio.windows import from_bounds

LON0, LAT0 = 112.7886, -7.3337            # titik (0,0) dunia game
KOTAK = (112.778, 112.799, -7.343, -7.323)  # bujur min/maks, lintang min/maks
RILIS = '2026-12-16.0'
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cache')
CA = os.environ.get('SSL_CERT_FILE') or os.environ.get('CURL_CA_BUNDLE')
os.environ.update(AWS_NO_SIGN_REQUEST='YES', GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',
                  CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif')
if CA: os.environ['CURL_CA_BUNDLE'] = CA


def s3_overture():
    kw = {}
    if os.environ.get('HTTPS_PROXY'):
        p = urlparse(os.environ['HTTPS_PROXY'])
        kw['proxy_options'] = {'scheme': 'http', 'host': p.hostname, 'port': p.port}
    if CA: kw['tls_ca_file_path'] = CA
    return fs.S3FileSystem(anonymous=True, region='us-west-2', **kw)


def overture(s3, tema, tipe):
    x0, x1, y0, y1 = KOTAK
    dasar = f'overturemaps-us-west-2/release/{RILIS}/theme={tema}/type={tipe}/'
    berkas = [f.path for f in s3.get_file_info(fs.FileSelector(dasar)) if f.path.endswith('.parquet')]

    def baca(f):
        pf = pq.ParquetFile(s3.open_input_file(f)); md = pf.metadata
        idx = {md.schema.column(i).path: i for i in range(md.num_columns)}
        simpan = []
        for g in range(md.num_row_groups):
            st = lambda n: md.row_group(g).column(idx[n]).statistics
            if st('bbox.xmin').min <= x1 and st('bbox.xmax').max >= x0 and st('bbox.ymin').min <= y1 and st('bbox.ymax').max >= y0:
                simpan.append(g)
        if not simpan: return None
        tb = pf.read_row_groups(simpan); b = tb['bbox'].combine_chunks()
        m = pc.and_(pc.and_(pc.less_equal(b.field('xmin'), x1), pc.greater_equal(b.field('xmax'), x0)),
                    pc.and_(pc.less_equal(b.field('ymin'), y1), pc.greater_equal(b.field('ymax'), y0)))
        r = tb.filter(m); return r if r.num_rows else None

    with ThreadPoolExecutor(12) as ex: hasil = [r for r in ex.map(baca, berkas) if r is not None]
    if not hasil: return print(f'{tema}/{tipe}: kosong')
    tb = pa.concat_tables(hasil, promote_options='default')
    pq.write_table(tb, f'{CACHE}/{tema}_{tipe}.parquet'); print(f'{tema}/{tipe}: {tb.num_rows}')


def potong(url, setengah=(420, 300)):
    """Baca potongan raster di sekitar titik asal; kembalikan array, offset (m), ukuran piksel (m)."""
    with rasterio.open('/vsicurl/' + url) as d:
        X, Y = Transformer.from_crs(4326, d.crs, always_xy=True).transform(LON0, LAT0)
        k = 1 / math.cos(math.radians(LAT0)) if d.crs.to_epsg() == 3857 else 1.0
        if not (d.bounds.left < X < d.bounds.right and d.bounds.bottom < Y < d.bounds.top): return None
        w = from_bounds(X - setengah[0]*k, Y - setengah[1]*k, X + setengah[0]*k, Y + setengah[1]*k, d.transform).round_offsets().round_lengths()
        t = d.window_transform(w)
        return d.read(window=w), ((t.c - X)/k, (t.f - Y)/k), d.res[0]/k


def tinggi_gedung():
    import json, urllib.request
    ember = 'https://storage.googleapis.com/open-buildings-temporal-data/'
    api = 'https://storage.googleapis.com/storage/v1/b/open-buildings-temporal-data/o?maxResults=1000&prefix=v1/geotiffs/2dd7c_%d_06_30/'
    keluar = {}
    for th in (2018, 2021, 2023):
        nama = [i['name'] for i in json.load(urllib.request.urlopen(api % th))['items'] if i['name'].endswith('.tif')]
        with ThreadPoolExecutor(16) as ex:
            for r in ex.map(lambda n: potong(ember + n), nama):
                if r is not None: keluar[f't{th}'], keluar['off'], keluar['res'] = r[0][1], np.array(r[1]), r[2]; keluar[f'p{th}'] = r[0][2]
    np.savez_compressed(f'{CACHE}/tinggi.npz', **keluar); print('tinggi gedung:', keluar['t2023'].shape)


def satelit():
    adegan = ['S2B_49MFM_20260901_0', 'S2B_49MFM_20260911_0', 'S2B_49MFM_20260921_0', 'S2C_49MFM_20260906_0', 'S2A_49MFM_20260809_0',
              'S2B_49MFM_20260812_0', 'S2B_49MFM_20260815_0', 'S2B_49MFM_20260822_0', 'S2B_49MFM_20260825_0', 'S2C_49MFM_20260827_0']
    def url(a, f):
        t = a.split('_')[2]; return f'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/49/M/FM/{t[:4]}/{int(t[4:6])}/{a}_L2A/{f}.tif'
    with ThreadPoolExecutor(10) as ex:
        tci = list(ex.map(lambda a: potong(url(a, 'TCI'), (450, 350)), adegan))
        b8 = list(ex.map(lambda a: potong(url(a, 'B08'), (450, 350)), adegan)); b4 = list(ex.map(lambda a: potong(url(a, 'B04'), (450, 350)), adegan))
    ndvi = [(n[0][0].astype(float) - r[0][0]) / np.maximum(n[0][0].astype(float) + r[0][0], 1) for n, r in zip(b8, b4)]
    np.savez_compressed(f'{CACHE}/satelit.npz', rgb=np.median(np.stack([t[0] for t in tci]), 0), ndvi=np.median(np.stack(ndvi), 0), off=np.array(tci[0][1]), res=tci[0][2])
    print('satelit:', len(adegan), 'adegan')


def kanopi():
    r = potong('https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/310102020.tif')
    np.savez_compressed(f'{CACHE}/kanopi.npz', a=r[0][0], off=np.array(r[1]), res=r[2]); print('kanopi:', r[0].shape)


if __name__ == '__main__':
    os.makedirs(CACHE, exist_ok=True); t = time.time(); s3 = s3_overture()
    for a in [('buildings', 'building'), ('transportation', 'segment'), ('base', 'land_use'), ('base', 'infrastructure'), ('base', 'water')]: overture(s3, *a)
    tinggi_gedung(); satelit(); kanopi(); print(round(time.time() - t), 'detik')
