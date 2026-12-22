"""Kurasi suara paru: rekaman asli (HF_Lung_V1, SPRSound, HF_Tracheal_V1) + rekonstruksi akustik berlabel.

Pakai: python build_audio.py <HF_Lung test/> <spr.pkl> <HF_Tracheal Test/> <folder keluaran> <berkas json>
Pengolahan rekaman asli sengaja minimal: buang DC, resampling, normalisasi puncak, fade 30 ms.
"""
import sys, os, json, pickle
import numpy as np, soundfile as sf
from scipy.signal import resample_poly, butter, sosfiltfilt

HF, SPR, TR, OUT, JS = sys.argv[1:6]
os.makedirs(OUT, exist_ok=True)
FS = 22050
spr = pickle.load(open(SPR, "rb"))
p = lambda t: sum(float(v) * m for v, m in zip(t.split(":"), (3600, 60, 1)))
KIND = {"I": "insp", "E": "exp", "D": "crackle", "Wheeze": "wheeze", "Rhonchi": "rhonchi", "Stridor": "stridor",
        "Fine Crackle": "crackle", "Coarse Crackle": "crackle", "Wheeze+Crackle": "wheeze", "Normal": "insp"}


def hf(name):
    x, fs = sf.read(f"{HF}/{name}.wav")
    ev = [l.split() for l in open(f"{HF}/{name}_label.txt") if l.strip()]
    return x, fs, [dict(k=KIND[a], a=round(p(b), 2), b=round(p(c), 2)) for a, b, c in ev]


def sp(name):
    j, w, d = spr[name]
    x, fs = sf.read(w); x = x if x.ndim == 1 else x[:, 0]
    return x, fs, [dict(k=KIND[e["type"]] if e["type"] != "Normal" else "normal", a=round(int(e["start"]) / 1000, 2), b=round(int(e["end"]) / 1000, 2)) for e in d["event_annotation"]]


def tr(name):
    x, fs = sf.read(f"{TR}/{name}.wav")
    return (x if x.ndim == 1 else x[:, 0]), fs, []


rng = np.random.default_rng(7)
def noise(n, lo, hi, tilt):
    f = np.fft.rfftfreq(n, 1 / FS); w = np.zeros_like(f)
    k = (f > lo * .5) & (f < hi * 2); w[k] = (np.maximum(f[k], lo) / lo) ** (-tilt)
    w *= 1 / (1 + (lo / np.maximum(f, 1)) ** 6) / (1 + (f / hi) ** 8)
    y = np.fft.irfft(w * np.exp(2j * np.pi * rng.random(len(f))), n)
    return y / np.std(y)


def phase(n, a, b, rise=.35, fall=.4):
    t = np.arange(n) / FS; u = np.clip((t - a) / (b - a), 0, 1)
    e = np.where((t >= a) & (t <= b), np.minimum(np.clip(u / rise, 0, 1), np.clip((1 - u) / fall, 0, 1)), 0)
    return np.sin(e * np.pi / 2) ** 2


def synth(kind):
    T = 14.0; n = int(T * FS); y = np.zeros(n); ev = []; cyc = 3.5
    for c in range(4):
        t0 = .15 + c * cyc
        if kind == "bronkial":      # inspirasi pendek, jeda, ekspirasi lebih panjang & keras; spektrum lebar
            i, e = (t0, t0 + 1.0), (t0 + 1.2, t0 + 2.9)
            y += phase(n, *i) * noise(n, 110, 1100, .55) * .7 + phase(n, *e) * noise(n, 110, 1000, .5) * 1.0
        elif kind == "bronkovesikular":  # inspirasi ~ ekspirasi, tanpa jeda
            i, e = (t0, t0 + 1.4), (t0 + 1.45, t0 + 2.85)
            y += phase(n, *i) * noise(n, 100, 650, .9) + phase(n, *e) * noise(n, 100, 600, .95) * .85
        else:                        # gesekan pleura: letupan pendek frekuensi rendah, bifasik
            i, e = (t0, t0 + 1.2), (t0 + 1.5, t0 + 2.8)
            y += (phase(n, *i) * noise(n, 100, 500, 1.1) + phase(n, *e) * noise(n, 100, 450, 1.2) * .5) * .16
            for a, b, m in ((*i, 15), (*e, 13)):
                for s in np.sort(rng.uniform(a + .12, b - .1, m)):
                    d = rng.uniform(.018, .045); k = int(d * FS); q = int(s * FS); f0 = rng.uniform(120, 320)
                    tt = np.arange(k) / FS
                    y[q:q + k] += np.sin(np.pi * tt / d) ** .7 * (np.sin(2 * np.pi * f0 * tt + rng.random() * 6) + .7 * noise(k, 100, 450, .8)) * rng.uniform(.6, 1.4) * 1.3
        ev += [dict(k="insp", a=round(i[0], 2), b=round(i[1], 2)), dict(k="exp", a=round(e[0], 2), b=round(e[1], 2))]
    return y, FS, ev


CLIPS = {
    "vesikular": hf("steth_20190815_10_00_37"),
    "trakeal": tr("trunc_type2_20200605_085336_00000123"),
    "bronkial": synth("bronkial"),
    "bronkovesikular": synth("bronkovesikular"),
    "wheeze": hf("steth_20190806_16_43_10"),
    "wheeze-polifonik": hf("steth_20190920_20_41_45"),
    "ronki": hf("steth_20191027_12_35_01"),
    "ronki-anak": sp("41226005_3.9_1_p4_980"),
    "krepitasi-halus": sp("65019620_3.4_0_p2_1790"),
    "krepitasi-dewasa": hf("steth_20190815_10_03_33"),
    "krepitasi-kasar": sp("41240513_6.8_0_p1_25840"),
    "krepitasi-kasar-2": sp("41090976_3.7_0_p4_6964"),
    "stridor": sp("65094936_1.5_0_p2_21775"),
    "stridor-dewasa": hf("trunc_2019-08-21-10-05-00-L2_7"),
    "gesekan-pleura": synth("rub"),
}
meta = {}
for k, (x, fs, ev) in CLIPS.items():
    x = np.asarray(x, float); x = x - x.mean()
    g = np.gcd(FS, int(fs)); y = resample_poly(x, FS // g, int(fs) // g) if fs != FS else x
    pk = np.percentile(np.abs(y), 99.95); y = np.clip(y / pk * .85, -1, 1)
    n = int(.03 * FS); r = np.linspace(0, 1, n); y[:n] *= r; y[-n:] *= r[::-1]
    sf.write(f"{OUT}/{k}.mp3", y, FS, format="MP3", subtype="MPEG_LAYER_III")
    b = 480; m = len(y) // b; pks = np.abs(y[:m * b]).reshape(b, m).max(1)
    meta[k] = dict(dur=round(len(y) / FS, 2), srcRate=int(fs), events=sorted(ev, key=lambda e: e["a"]), peaks=[round(float(v), 3) for v in pks])
json.dump(meta, open(JS, "w"), separators=(",", ":"))
print({k: (v["dur"], len(v["events"]), os.path.getsize(f"{OUT}/{k}.mp3") // 1024) for k, v in meta.items()})
