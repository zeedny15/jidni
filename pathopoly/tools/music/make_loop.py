"""
Potong rekaman 3 putaran menjadi satu putaran yang bisa disambung tanpa jeda.

Rekaman MIDI 3 putaran dirender sekaligus sehingga gema akhir putaran 1
sudah terekam di awal putaran 2. Skrip ini:
  1. mengukur periode sebenarnya P (sampel) dengan korelasi silang 2 detik
     pertama putaran 2 vs putaran 3, tepat di titik sambungan (fluidsynth
     membulatkan waktu event, jadi P bisa beda beberapa puluh sampel dari
     panjang teoretis, dan pergeserannya berubah di tengah putaran);
  2. mengambil x[P : 2P + 1 detik] (putaran 2 + 1 detik lanjutan untuk
     silang-pudar di pemutar), mono, puncak dinormalkan ke -1.2 dBFS.

Pemutar (src/client/lib/sound.ts, MARS_LOOP_SEC) memakai P / 44100 sebagai
panjang satu putaran: jika P berubah, perbarui konstanta itu.

Pakai: python3 make_loop.py loop3.wav <cycle_sec> keluaran.wav
"""
import sys
import wave

import numpy as np

src, cycle_sec, dst = sys.argv[1], float(sys.argv[2]), sys.argv[3]
w = wave.open(src)
sr, ch, n = w.getframerate(), w.getnchannels(), w.getnframes()
assert w.getsampwidth() == 2, "harap WAV 16-bit"
x = np.frombuffer(w.readframes(n), dtype=np.int16).reshape(-1, ch).mean(axis=1) / 32768.0

Ls = int(round(cycle_sec * sr))
a = Ls                    # 2 detik pertama putaran 2 (daerah sambungan)
seg = x[a : a + 2 * sr]
best, P = -2.0, Ls
for lag in range(Ls - 400, Ls + 401):
    b = x[a + lag : a + lag + len(seg)]
    c = float(np.dot(seg, b) / (np.linalg.norm(seg) * np.linalg.norm(b) + 1e-12))
    if c > best:
        best, P = c, lag
print(f"teoretis {Ls} sampel, terukur P={P} ({P / sr:.12f} s), korelasi {best:.4f}")

y = x[P : 2 * P + sr]
gain = 10 ** (-1.2 / 20) / np.abs(y).max()
y = y * gain
print(f"gain {20 * np.log10(gain):+.3f} dB, panjang {len(y) / sr:.3f} s")
o = wave.open(dst, "wb")
o.setnchannels(1)
o.setsampwidth(2)
o.setframerate(sr)
o.writeframes((np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes())
o.close()
