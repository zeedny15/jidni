"""Siapkan citra radiologi: foto toraks (covid-chestxray-dataset, lisensi per gambar) dan tumpukan CT (NLST via IDC).

Pakai: python build_radiology.py <repo covid-chestxray-dataset> <folder keluaran> <json> [xray|ct]
CT disimpan 8-bit dengan pemetaan linier HU -1100..400 supaya window/level tetap bisa diubah di peramban.
"""
import sys, os, json, io, re, urllib.request, urllib.parse, concurrent.futures as cf
import numpy as np, pandas as pd, pydicom
from PIL import Image
from scipy import ndimage as ndi

REPO, OUT, JS = sys.argv[1:4]
WHAT = sys.argv[4] if len(sys.argv) > 4 else "xray,ct"
os.makedirs(OUT, exist_ok=True)
meta = json.load(open(JS)) if os.path.exists(JS) else dict(xray={}, ct={})
B = "https://idc-open-data.s3.amazonaws.com/"
XRAY = {
    "normal-pa": "b0f1684d1ee90dc09deef015e29dae_jumbo.jpeg", "normal-lateral": "a8ef731d274b273f1526d8d0ffbe3b_jumbo.jpeg", "normal-pa-2": "2c35005f.jpg",
    "pneumonia-rul-pa": "right-upper-lobe-pneumonia-9-PA.jpg", "pneumonia-rul-lateral": "right-upper-lobe-pneumonia-9-L.jpg",
    "pneumonia-rml-pa": "1538fbfe9d0872739b00f5a51e4fdc_jumbo.jpeg", "pneumonia-rml-lateral": "49eca411aa2d4ccd73df21a209a551_jumbo.jpeg",
    "tb-pa": "b2f42e0cdfcbe32f189eb467b05e24_jumbo.jpg", "tb-lateral": "ca21ce8053252fb93cbbe0f7729ce3_jumbo.jpg", "tb-milier": "d815245ec98b5f0efc73b89daef72c_jumbo.jpg",
    "efusi-pa": "parapneumonic-effusion-1-PA.png", "efusi-lateral": "parapneumonic-effusion-1-L.png", "efusi-masif": "000012.jpg",
    "pneumotoraks-ap": "post-intubuation-pneumomediastium-and-pneumothorax-background-covid-19-pneumonia-day7.jpg",
    "hidropneumotoraks-pa": "000010.jpg", "hidropneumotoraks-lateral": "000009.jpg",
    "atelektasis-pa": "4e74cbafeab0bfd317a93e1aace6cf_jumbo.jpg", "atelektasis-lateral": "e0e3a6526a3fecadfca2be13242798_jumbo.jpg",
    "edema-ap": "078d2e0b3e4fec1d603efb0e818c31_jumbo.jpeg", "edema-ap-2": "article_river_1a00a3c07ea311eab70491c6fb93d336-figure-2.png",
    "kardiomegali-ap": "16654_1_1.png", "ild-ap": "3392dc7d262e28423caca517f98c2e_jumbo.jpeg", "ild-lateral": "83cfee622ebe92fd5c14ce5b4da35e_jumbo.jpeg",
    "ards-ap": "ARDSSevere.png", "ards-sebelum": "000001-6.jpg", "ards-sesudah": "000002-4.jpg",
}
CT = {  # id: (series IDC, pid, tahun skrining)
    "ct-normal": ("a0b04a49-d57e-4932-a62c-e3e87daa793a", "200937", 0),
    "ct-emfisema": ("23458267-e17c-4a45-b8ca-2663d57ca318", "126120", 2),
    "ct-fibrosis": ("9558108c-eefe-4688-a4ee-6d83cebb5ea4", "123696", 1),
    "ct-massa": ("ffb692be-14f5-4aa5-8b56-3b87da0af9fd", "204909", 0),
    "ct-efusi": ("6e3d3ef3-b942-4320-a094-13701c8ee768", "120011", 0),
}


def xray(kv):
    k, f = kv
    im = Image.open(f"{REPO}/images/{f}").convert("L"); src = im.size
    if max(im.size) > 1600: im.thumbnail((1600, 1600), Image.LANCZOS)
    if k == "normal-pa-2":
        a = np.asarray(im, float); lo, hi = np.percentile(a, [1, 99.5]); im = Image.fromarray(np.clip((a - lo) / (hi - lo) * 235, 0, 255).astype(np.uint8))
    im.save(f"{OUT}/{k}.webp", quality=84, method=6)
    return k, dict(file=f, w=im.width, h=im.height, src=list(src))


def keys(u):
    ks, tok = [], ""
    while True:
        x = urllib.request.urlopen(B + f"?list-type=2&prefix={u}/" + (f"&continuation-token={urllib.parse.quote(tok)}" if tok else ""), timeout=40).read().decode()
        ks += re.findall(r"<Key>([^<]+)</Key>", x); m = re.search(r"<NextContinuationToken>([^<]+)<", x)
        if not m: return ks
        tok = m.group(1)


def get(k):
    for a in range(5):
        try: d = pydicom.dcmread(io.BytesIO(urllib.request.urlopen(B + k, timeout=40).read())); break
        except Exception:
            if a == 4: raise
    v = d.pixel_array.astype(np.float32) * float(d.RescaleSlope) + float(d.RescaleIntercept)
    return float(d.ImagePositionPatient[2]), v, (float(d.PixelSpacing[0]), float(d.SliceThickness), str(d.get("ConvolutionKernel", "")), str(d.get("KVP", "")))


def ct(kv):
    k, (u, pid, yr) = kv
    with cf.ThreadPoolExecutor(12) as ex: R = sorted(ex.map(get, keys(u)), key=lambda r: -r[0])
    z = np.array([r[0] for r in R]); v = np.stack([r[1] for r in R]); ps, th, ker, kvp = R[0][2]
    body = ndi.binary_opening(v[::4, ::4, ::4] > -300, iterations=1)
    lab, n = ndi.label(body); body = lab == 1 + np.argmax(ndi.sum(body, lab, range(1, n + 1)))
    fill = np.stack([ndi.binary_fill_holes(b) for b in body]); lung = ndi.binary_opening(fill & ~body & (v[::4, ::4, ::4] < -400), iterations=1)
    area = lung.sum((1, 2)); ok = np.where(area > area.max() * .06)[0]; a, b = ok[0] * 4, min(len(z) - 1, ok[-1] * 4 + 3)
    ys, xs = np.where(fill[ok[0]:ok[-1] + 1].any(0)); y0, y1, x0, x1 = ys.min() * 4, ys.max() * 4 + 4, xs.min() * 4, xs.max() * 4 + 4
    s = min(512, max(y1 - y0, x1 - x0) + 8); cy, cx = (y0 + y1) // 2, (x0 + x1) // 2
    y0 = int(np.clip(cy - s // 2, 0, 512 - s)); x0 = int(np.clip(cx - s // 2, 0, 512 - s))
    enc = lambda q: np.clip((q + 1100) / 1500 * 255, 0, 255).astype(np.uint8)
    os.makedirs(f"{OUT}/{k}", exist_ok=True); N = 40
    ix = np.unique(np.round(np.linspace(a, b, N)).astype(int)); kb = 0
    for i, j in enumerate(ix):
        f = f"{OUT}/{k}/a{i:02d}.webp"; Image.fromarray(enc(v[j, y0:y0 + s, x0:x0 + s])).save(f, quality=78, method=6); kb += os.path.getsize(f) // 1024
    dz = abs(np.median(np.diff(z))); M = 14; ycs = np.linspace(ys.min() * 4 + (ys.max() - ys.min()) * 4 * .22, ys.min() * 4 + (ys.max() - ys.min()) * 4 * .8, M).astype(int)
    for i, y in enumerate(ycs):
        c = v[a:b + 1, max(0, y - 1):y + 2, x0:x0 + s].mean(1); h = int(round(c.shape[0] * dz / ps))
        f = f"{OUT}/{k}/k{i:02d}.webp"; Image.fromarray(enc(c)).resize((s, h), Image.BICUBIC).save(f, quality=78, method=6); kb += os.path.getsize(f) // 1024
    return k, dict(series=u, pid=pid, year=yr, n=len(ix), size=s, mm=round(ps, 4), th=th, dz=round(float(dz), 2), kernel=ker, kvp=kvp, nk=M, kh=h, zs=[round(float(z[j] - z[a]), 1) for j in ix], kb=kb)


if "xray" in WHAT:
    with cf.ThreadPoolExecutor(4) as ex: meta["xray"] = dict(ex.map(xray, XRAY.items()))
    d = pd.read_csv(f"{REPO}/metadata.csv").set_index("filename")
    for k, m in meta["xray"].items():
        r = d.loc[m["file"]]; m.update(license=str(r.license), url=str(r.url), view=str(r["view"]), age=None if pd.isna(r.age) else int(r.age), sex=None if pd.isna(r.sex) else r.sex)
for part in [p for p in WHAT.split(",") if p.startswith("ct")]:
    for kv in CT.items():
        if part == "ct" or part == kv[0]: k, m = ct(kv); meta["ct"][k] = m; json.dump(m, open(f"{OUT}/{k}.json", "w"))
for k in CT:
    if os.path.exists(f"{OUT}/{k}.json"): meta["ct"][k] = json.load(open(f"{OUT}/{k}.json"))
json.dump(meta, open(JS, "w"), indent=0)
print({k: v["kb"] for k, v in meta["ct"].items()})
