"""Aransemen piano Mars Bela Negara (cipt. Dharma Oratmangun).

Melodi disalin dari not angka resmi Kemhan (4/4, Marcia), dimainkan dalam
Bes mayor (do = Bes), sama dengan versi paduan suara UPN "Veteran" Jatim.

Struktur loop (+/- 2:40):
  Putaran A (lembut): intro 3 birama, lagu lengkap, bagian akhir diulang.
  Putaran B (mars) : melodi oktaf + iringan mars, bagian akhir diulang,
                     ritardando, lalu 1 birama ekor (gema) sebelum loop.
"""
import random
import sys

import mido

random.seed(7)

TPB = 480  # tick per ketukan
BPM = 100

# ---------------------------------------------------------------- melodi
# (derajat, ketukan). Derajat: "1".."7", awalan "#" = naik setengah,
# akhiran "'" = oktaf atas, "r" = diam.
DEG = {"1": 0, "2": 2, "3": 4, "4": 5, "5": 7, "6": 9, "7": 11}
DO = 58  # Bes3


def pitch(tok, do=DO):
    sharp = tok.startswith("#")
    t = tok.lstrip("#")
    up = t.count("'")
    return do + DEG[t[0]] + (1 if sharp else 0) + 12 * up


def dp(a, b):  # pasangan bertitik: 3/4 + 1/4 ketukan
    return [(a, 0.75), (b, 0.25)]


PICK = dp("3", "4")
B = {}
B[1] = [("5", 1)] + dp("5", "5") + dp("6", "5") + dp("#4", "5")
B[2] = [("3'", 1), ("1'", 2)] + dp("3", "4")
B[3] = [("5", 1)] + dp("5", "5") + dp("6", "5") + dp("6", "1'")
B[4] = [("7", 3), ("2'", 0.5), ("1'", 0.5)]
B[5] = [("7", 1)] + dp("7", "6") + dp("7", "6") + dp("7", "1'")
B[6] = [("7", 1), ("6", 2)] + dp("2", "3")
B[7] = [("4", 1)] + dp("4", "5") + dp("7", "6") + dp("5", "4")
B[8] = [("3", 3)] + dp("3", "4")
B[9] = B[1]
B[10] = [("3'", 1), ("1'", 2)] + dp("3'", "2'")
B[11] = [("1'", 1)] + dp("1'", "1'") + dp("2'", "1'") + dp("2'", "3'")
B[12] = [("4'", 3)] + dp("6", "6")
B[13] = dp("4'", "4'") + dp("4'", "3'") + [("2'", 1)] + dp("2'", "2'")
B[14] = dp("5'", "5'") + dp("3'", "2'") + [("1'", 1)] + dp("7", "6")
B[15] = dp("5", "5") + dp("4'", "4'") + dp("3'", "1'") + dp("2'", "7")
B[16] = [("1'", 3), ("1'", 1)]
B[17] = [("6", 1)] + dp("6", "6") + dp("2'", "1'") + dp("7", "6")
B[18] = [("5", 3)] + dp("5", "6")
B[19] = [("5", 1)] + dp("2", "3") + dp("4", "3") + dp("4", "6")
B[20] = [("5", 3), ("1'", 1)]
B[21] = [("6", 1)] + dp("6", "6") + dp("2'", "7") + dp("7", "6")
B[22] = [("5", 1), ("3'", 2), ("3'", 1)]
B[23] = [("2'", 1)] + dp("2'", "2'") + dp("3'", "2'") + dp("3'", "#4'")
B[24] = [("5'", 3), ("r", 1)]
B[25] = [("4'", 1)] + dp("4'", "3'") + [("2'", 1)] + dp("2'", "2'")
B[26] = B[14]
B[27] = B[15]
END_REST = [("1'", 3), ("r", 1)]
END_PICK = [("1'", 3)] + PICK
END_FINAL = [("1'", 4)]

# ---------------------------------------------------------------- akor
# Ditulis langsung dalam Bes mayor, satu akor per ketukan.
CH = {
    "Bb": [10, 2, 5], "Eb": [3, 7, 10], "F": [5, 9, 0], "F7": [5, 9, 0, 3],
    "Cm": [0, 3, 7], "C7": [0, 4, 7, 10], "Gm": [7, 10, 2], "Dm": [2, 5, 9],
}
H = {
    1: "Bb Bb Eb C7", 2: "Bb Bb Gm Gm", 3: "Bb Bb Eb Eb", 4: "F F F F",
    5: "F F F F7", 6: "F C7 C7 F7", 7: "F7 F7 F7 F7", 8: "Bb Bb Bb Bb",
    9: "Bb Bb Eb C7", 10: "Bb Bb Gm Gm", 11: "Bb Bb F7 Cm", 12: "Eb Eb Eb Eb",
    13: "Cm Cm F7 F7", 14: "Bb Bb Gm F", 15: "F7 F7 Bb F7", 16: "Bb Bb Bb Bb",
    17: "Eb Eb Cm F", 18: "Bb Bb Bb Bb", 19: "F7 F7 F7 F7", 20: "Bb Bb Bb Bb",
    21: "Eb Eb F F", 22: "Bb Bb Gm Gm", 23: "C7 C7 C7 C7", 24: "F F F F7",
    25: "Cm Cm F7 F7", 26: "Bb Bb Gm F", 27: "F7 F7 Bb F7",
}
H_END = "Bb Bb Bb Bb"  # birama akhir yang disambung pickup
H_REST = "Bb Bb Bb Bb"


def bass_root(name):
    pc = CH[name][0]
    # akar di G1..F#2 (31..42)
    n = 24 + pc
    while n < 31:
        n += 12
    return n


def tones_in(name, lo, hi, drop_fifth=True):
    pcs = CH[name]
    out = [n for n in range(lo, hi) if n % 12 in pcs]
    if drop_fifth and len(pcs) == 4:
        fifth = pcs[2]
        out = [n for n in out if n % 12 != fifth]
    return out[:3]


# ---------------------------------------------------------------- penulis
class Track:
    def __init__(self):
        self.ev = []  # (tick, order, msg)

    def note(self, t_beats, dur_beats, n, vel, legato=0.98, ch=0):
        jitter = random.uniform(-0.012, 0.012)
        on = max(0, int(round((t_beats + jitter) * TPB)))
        off = max(on + 10, int(round((t_beats + dur_beats * legato) * TPB)))
        vel = max(1, min(127, int(vel + random.uniform(-4, 4))))
        self.ev.append((on, 1, mido.Message("note_on", note=n, velocity=vel, channel=ch)))
        self.ev.append((off, 0, mido.Message("note_off", note=n, velocity=0, channel=ch)))

    def cc(self, t_beats, ctl, val, ch=0):
        self.ev.append((int(round(t_beats * TPB)), 0, mido.Message("control_change", control=ctl, value=val, channel=ch)))

    def tempo(self, t_beats, bpm):
        self.ev.append((int(round(t_beats * TPB)), -1, mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(bpm))))

    def to_track(self):
        tr = mido.MidiTrack()
        last = 0
        for tick, _, msg in sorted(self.ev, key=lambda e: (e[0], e[1])):
            tr.append(msg.copy(time=tick - last))
            last = tick
        return tr


T = Track()
T.tempo(0, BPM)
T.cc(0, 0, 0)
T.ev.append((0, -1, mido.Message("program_change", program=0, channel=0)))
T.cc(0, 7, 110)
T.cc(0, 91, 42)  # kirim reverb


def melody(t, bar, style, dyn=1.0):
    for tok, d in bar:
        if tok != "r":
            accent = 6 if abs((t % 4)) < 1e-6 else (2 if abs((t % 4) - 2) < 1e-6 else 0)
            if style == "A":
                T.note(t, d, pitch(tok), (74 + accent) * dyn, legato=0.96)
            else:
                T.note(t, d, pitch(tok) + 12, (86 + accent) * dyn, legato=0.9)
                T.note(t, d, pitch(tok), (70 + accent) * dyn, legato=0.9)
        t += d
    return t


def pedal(t, beats):
    T.cc(t + 0.02, 64, 0)
    T.cc(t + 0.08, 64, 100)


def accomp(t, chords, style, dyn=1.0, beats=4):
    ch = chords.split()[:beats]
    if style == "A":
        b = 0
        while b < len(ch):
            c = ch[b]
            pedal(t + b, 1)
            two = b % 2 == 0 and b + 1 < len(ch) and ch[b + 1] == c
            r = bass_root(c)
            up = tones_in(c, r + 8, r + 21, drop_fifth=False)
            if two:
                seq = [r, r + 7, up[0] if up else r + 12, up[1] if len(up) > 1 else r + 12]
                for i, n in enumerate(seq):
                    T.note(t + b + i * 0.5, 0.5 * (4 - i), n, (50 if i == 0 else 40) * dyn, legato=1.0)
                b += 2
            else:
                seq = [r, up[0] if up else r + 7]
                for i, n in enumerate(seq):
                    T.note(t + b + i * 0.5, 1.0 - i * 0.5, n, (50 if i == 0 else 40) * dyn, legato=1.0)
                b += 1
    else:
        for b, c in enumerate(ch):
            if b in (0, 2):
                pedal(t + b, 2)
                r = bass_root(c)
                if b == 2 and ch[0] == c:
                    r = r + 7 if r + 7 <= 45 else r - 5
                T.note(t + b, 0.9, r, 76 * dyn, legato=0.95)
                T.note(t + b, 0.9, r + 12, 60 * dyn, legato=0.95)
            else:
                for n in tones_in(c, 50, 62):
                    T.note(t + b, 0.45, n, 54 * dyn, legato=0.95)
    return t + beats


def bar(t, notes, chords, style, dyn=1.0):
    melody(t, notes, style, dyn)
    return accomp(t, chords, style, dyn)


t = 0.0
# ---------------- Putaran A: lembut
t = bar(t, B[26], H[26], "A", 0.8)
t = bar(t, B[27], H[27], "A", 0.85)
t = bar(t, END_PICK, H_END, "A", 0.85)
for i in range(1, 25):
    t = bar(t, B[i], H[i], "A", 1.0 if i < 17 else 1.06)
for i in (25, 26, 27):
    t = bar(t, B[i], H[i], "A", 1.06)
t = bar(t, END_REST, H_REST, "A", 1.0)
for i in (25, 26, 27):
    t = bar(t, B[i], H[i], "A", 1.0)
t = bar(t, END_PICK, H_END, "A", 1.0)
# ---------------- Putaran B: mars
for i in range(1, 25):
    t = bar(t, B[i], H[i], "B", 0.95 if i < 17 else 1.0)
for i in (25, 26, 27):
    t = bar(t, B[i], H[i], "B", 1.0)
t = bar(t, END_REST, H_REST, "B", 1.0)
for i in (25, 26):
    t = bar(t, B[i], H[i], "B", 1.04)
# ritardando pada dua birama terakhir
RIT_AT = t
T.tempo(t, 92)
t = bar(t, B[27], H[27], "B", 1.04)
FINAL_AT = t
T.tempo(t, 88)
# akor penutup 4 ketukan, tetap berdenting (pedal ditahan) sampai intro putaran
# berikutnya masuk; arpeggio naik lembut di ketukan 3-4 sebagai jembatan
melody(t, END_FINAL, "B", 1.02)
pedal(t, 4)
r = bass_root("Bb")
for n in [r, r + 12] + tones_in("Bb", 50, 62) + [pitch("3'"), pitch("5'")]:
    T.note(t, 4, n, 66, legato=1.0)
for i, tok in enumerate(["5", "1'", "2'", "3'"]):
    T.note(t + 2 + i * 0.5, 2 - i * 0.5, pitch(tok), 46 + i * 3, legato=1.0)
t += 4
CYCLE_BEATS = t

# Panjang satu putaran (detik) dari peta tempo
CYCLE_SEC = RIT_AT * 60 / BPM + (FINAL_AT - RIT_AT) * 60 / 92 + (CYCLE_BEATS - FINAL_AT) * 60 / 88

# File MIDI berisi beberapa putaran identik berturut-turut. Render-nya dipotong
# tepat satu putaran dari tengah (lihat README) sehingga gema akhir lagu sudah
# ada di awal file dan loop tersambung tanpa jeda.
CYCLES = int(sys.argv[2]) if len(sys.argv) > 2 else 3
cycle_ticks = int(round(CYCLE_BEATS * TPB))
events = list(T.ev)
T.ev = []
for k in range(CYCLES):
    for tick, order, msg in events:
        T.ev.append((tick + k * cycle_ticks, order, msg))

mid = mido.MidiFile(ticks_per_beat=TPB)
mid.tracks.append(T.to_track())
out = sys.argv[1] if len(sys.argv) > 1 else "mars.mid"
mid.save(out)
print(f"cycle_beats={CYCLE_BEATS} cycle_sec={CYCLE_SEC:.6f}")
