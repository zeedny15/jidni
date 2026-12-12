/**
 * Efek suara disintesis langsung dengan Web Audio API. Musik latar ada dua:
 * - "mars": aransemen piano Mars Bela Negara (file MP3, disambung tanpa jeda lewat Web Audio)
 * - "orisinal": musik instrumental PATHOPOLY yang disintesis (tanpa file)
 */
import marsUrl from '../assets/audio/mars-bela-negara-piano.mp3?url';
import { getPrefs, type MusicTrack } from './prefs';

let ctx: AudioContext | null = null;
let sfxGain: GainNode | null = null;
let musicGain: GainNode | null = null;
let musicTimer: number | null = null;
let marsEl: HTMLAudioElement | null = null;
let marsRouted = false;
/** Pengecil musik latar sementara (mis. saat irama dansa diputar) */
let duck = 1;

function ac() {
  if (!ctx) {
    const C = window.AudioContext || (window as any).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    sfxGain = ctx.createGain();
    sfxGain.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.connect(ctx.destination);
    applyVolumes();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function applyVolumes() {
  const p = getPrefs();
  if (sfxGain) sfxGain.gain.value = p.sfx ? p.sfxVolume * 0.5 : 0;
  if (musicGain) musicGain.gain.value = (p.music ? p.musicVolume * 0.4 : 0) * duck;
  if (marsEl && !marsRouted) marsEl.volume = marsFallbackVolume();
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.6, glideTo?: number) {
  const c = ac();
  if (!c || !sfxGain || !getPrefs().sfx) return;
  const t = c.currentTime + start;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(sfxGain);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(start: number, dur: number, vol = 0.3, freq = 2000) {
  const c = ac();
  if (!c || !sfxGain || !getPrefs().sfx) return;
  const t = c.currentTime + start;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(sfxGain);
  src.start(t);
}

export const sfx = {
  unlock() {
    ac();
  },
  click() {
    tone(660, 0, 0.06, 'triangle', 0.25);
  },
  dice() {
    for (let i = 0; i < 7; i++) noise(i * 0.075, 0.05, 0.45, 1800 + Math.random() * 1600);
    tone(220, 0.55, 0.08, 'triangle', 0.3);
  },
  step() {
    tone(880 + Math.random() * 120, 0, 0.05, 'triangle', 0.18);
  },
  coin() {
    tone(1318, 0, 0.09, 'square', 0.12);
    tone(1760, 0.07, 0.22, 'square', 0.12);
  },
  pay() {
    tone(523, 0, 0.12, 'triangle', 0.3);
    tone(392, 0.1, 0.18, 'triangle', 0.3);
  },
  buy() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.07, 0.3, 'triangle', 0.3));
    noise(0, 0.08, 0.3, 500);
  },
  correct() {
    [659, 784, 988, 1318].forEach((f, i) => tone(f, i * 0.08, 0.35, 'sine', 0.35));
  },
  wrong() {
    tone(200, 0, 0.35, 'sawtooth', 0.15, 120);
    tone(150, 0.12, 0.4, 'sawtooth', 0.12, 90);
  },
  card() {
    noise(0, 0.18, 0.35, 3500);
    tone(500, 0.05, 0.15, 'sine', 0.15, 900);
  },
  fanfare() {
    const seq = [523, 659, 784, 1046, 784, 1046, 1318];
    seq.forEach((f, i) => tone(f, i * 0.11, 0.4, 'triangle', 0.3));
    seq.forEach((f, i) => tone(f / 2, i * 0.11, 0.4, 'sine', 0.2));
  },
  alarm() {
    tone(880, 0, 0.18, 'square', 0.12);
    tone(660, 0.2, 0.18, 'square', 0.12);
    tone(880, 0.4, 0.18, 'square', 0.12);
  },
  turn() {
    tone(784, 0, 0.12, 'sine', 0.25);
    tone(1175, 0.1, 0.25, 'sine', 0.25);
  },
  /** Sapuan lembut saat panel dibuka */
  whoosh() {
    noise(0, 0.22, 0.22, 900);
    tone(300, 0, 0.2, 'sine', 0.08, 620);
  },
  back() {
    tone(620, 0, 0.07, 'triangle', 0.18, 420);
  },
  hover() {
    tone(1400, 0, 0.03, 'sine', 0.05);
  },
  select() {
    tone(660, 0, 0.08, 'triangle', 0.22);
    tone(990, 0.06, 0.14, 'triangle', 0.22);
  },
  /** Bunyi "power up" saat memulai pertandingan */
  start() {
    [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.06, 0.35, 'sawtooth', 0.07));
    [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.06, 0.45, 'triangle', 0.2));
    noise(0.28, 0.4, 0.15, 3000);
  },
  /** Bunyi mendarat sesuai jenis petak */
  land(kind: string) {
    switch (kind) {
      case 'disease':
        tone(523, 0, 0.12, 'triangle', 0.22);
        tone(784, 0.06, 0.18, 'sine', 0.2);
        break;
      case 'chance':
        [880, 1175, 1568].forEach((f, i) => tone(f, i * 0.05, 0.18, 'sine', 0.16));
        break;
      case 'clinical':
        tone(659, 0, 0.1, 'triangle', 0.2);
        tone(988, 0.08, 0.2, 'triangle', 0.18);
        break;
      case 'fee':
        tone(330, 0, 0.15, 'square', 0.1, 260);
        break;
      case 'start':
        [784, 988, 1318].forEach((f, i) => tone(f, i * 0.07, 0.22, 'square', 0.08));
        break;
      case 'goToIsolation':
        break;
      default:
        tone(700, 0, 0.1, 'sine', 0.18);
    }
  },
};

/* ---------- Musik latar instrumental (orisinal) ----------
 * Lagu pendek 8 birama dalam A minor (84 BPM), disusun khusus untuk PATHOPOLY dan dimainkan
 * dengan instrumen sintetis: harpa (pluck), marimba (melodi), pad string, bass, dan perkusi ringan.
 * Seluruh bunyi dibentuk dengan Web Audio, tanpa file audio eksternal.
 */

const BPM = 84;
const BEAT = 60 / BPM;
const BARS = 8;
/** Panjang satu putaran lagu (detik) */
export const LOOP_SEC = BARS * 4 * BEAT;

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
type Track = (n: AudioScheduledSourceNode) => void;

/** Progresi akor per birama: voicing pad dan nada akar bass */
const PROG = [
  { pad: [57, 60, 64], root: 45 }, // Am
  { pad: [53, 57, 60], root: 41 }, // F
  { pad: [55, 60, 64], root: 36 }, // C
  { pad: [55, 59, 62], root: 43 }, // G
  { pad: [57, 60, 64], root: 45 }, // Am
  { pad: [53, 57, 60], root: 41 }, // F
  { pad: [53, 57, 62], root: 38 }, // Dm
  { pad: [56, 59, 64], root: 40 }, // E
];
/** Pola harpa per setengah ketuk (indeks nada akor, diangkat satu oktaf) */
const HARP = [0, 1, 2, 1, 0, 2, 1, 2];
/** Melodi marimba: [birama, ketukan dalam birama, nada MIDI, durasi dalam ketukan] */
const MELODY: [number, number, number, number][] = [
  [0, 0, 76, 1], [0, 1, 72, 0.5], [0, 1.5, 74, 0.5], [0, 2, 76, 2],
  [1, 0, 81, 1.5], [1, 1.5, 79, 0.5], [1, 2, 77, 1], [1, 3, 76, 1],
  [2, 0, 79, 2], [2, 2, 76, 1], [2, 3, 72, 1],
  [3, 0, 74, 1], [3, 1, 71, 1], [3, 2, 74, 2],
  [4, 0, 72, 1], [4, 1, 76, 1], [4, 2, 81, 2],
  [5, 0, 79, 0.5], [5, 0.5, 81, 0.5], [5, 1, 77, 1], [5, 2, 72, 2],
  [6, 0, 74, 1.5], [6, 1.5, 77, 0.5], [6, 2, 76, 1], [6, 3, 74, 1],
  [7, 0, 71, 2], [7, 2, 76, 1], [7, 3, 71, 1],
];

/** Pad string: dua sawtooth per nada yang sedikit di-detune, difilter lembut */
function pad(c: BaseAudioContext, out: AudioNode, t: number, notes: number[], dur: number, vol: number, track: Track) {
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 950;
  lp.Q.value = 0.5;
  const g = c.createGain();
  const end = t + dur + 0.5;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.9);
  g.gain.setValueAtTime(vol, t + dur - 0.2);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  lp.connect(g).connect(out);
  for (const m of notes)
    for (const det of [-6, 6]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = hz(m);
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(end + 0.05);
      track(o);
    }
}

/** Harpa / gitar: sintesis Karplus-Strong (string digetarkan lalu meluruh alami) */
const pluckCache = new WeakMap<BaseAudioContext, Map<number, AudioBuffer>>();
function pluckBuffer(c: BaseAudioContext, midi: number) {
  let cache = pluckCache.get(c);
  if (!cache) {
    cache = new Map();
    pluckCache.set(c, cache);
  }
  const hit = cache.get(midi);
  if (hit) return hit;
  const sr = c.sampleRate;
  const n = Math.max(2, Math.round(sr / hz(midi)));
  const ring = new Float32Array(n);
  let seed = midi * 9301 + 49297;
  for (let i = 0; i < n; i++) {
    seed = (seed * 9301 + 49297) % 233280;
    ring[i] = (seed / 233280) * 2 - 1;
  }
  const len = Math.round(sr * 1.6);
  const buf = c.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  let idx = 0;
  for (let i = 0; i < len; i++) {
    const a = ring[idx];
    const b = ring[(idx + 1) % n];
    d[i] = a;
    ring[idx] = 0.4975 * (a + b);
    idx = (idx + 1) % n;
  }
  cache.set(midi, buf);
  return buf;
}
function pluck(c: BaseAudioContext, out: AudioNode, t: number, midi: number, vol: number, track: Track) {
  const src = c.createBufferSource();
  src.buffer = pluckBuffer(c, midi);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2800;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(lp).connect(g).connect(out);
  src.start(t);
  src.stop(t + 1.65);
  track(src);
}

/** Marimba: nada dasar sinus + dua parsial inharmonik yang cepat meluruh */
function bell(c: BaseAudioContext, out: AudioNode, t: number, midi: number, vol: number, len: number, track: Track) {
  const f = hz(midi);
  const decay = Math.max(0.5, Math.min(1.6, len * 2.5));
  const parts: [number, number, number][] = [
    [1, 1, decay],
    [3.95, 0.16, decay * 0.35],
    [9.2, 0.04, decay * 0.15],
  ];
  for (const [ratio, amp, dec] of parts) {
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = f * ratio;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * amp, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dec + 0.05);
    track(o);
  }
}

/** Bass pizzicato: segitiga yang difilter, meluruh cepat */
function bass(c: BaseAudioContext, out: AudioNode, t: number, midi: number, dur: number, vol: number, track: Track) {
  const o = c.createOscillator();
  o.type = 'triangle';
  o.frequency.value = hz(midi);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 420;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(lp).connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
  track(o);
}

/** Kick sintetis: sinus dengan sapuan nada turun */
function kick(c: BaseAudioContext, out: AudioNode, t: number, vol: number, track: Track) {
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(45, t + 0.16);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.35);
  track(o);
}

/** Hi-hat & snare lembut dari derau yang difilter */
const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseBuf(c: BaseAudioContext) {
  let b = noiseCache.get(c);
  if (!b) {
    b = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(c, b);
  }
  return b;
}
function noiseHit(c: BaseAudioContext, out: AudioNode, t: number, type: BiquadFilterType, freq: number, vol: number, decay: number, track: Track) {
  const src = c.createBufferSource();
  src.buffer = noiseBuf(c);
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 0.4, decay + 0.02);
  track(src);
}

/** Menjadwalkan satu putaran lagu mulai dari waktu t0 ke tujuan `out`. */
export function scheduleScore(c: BaseAudioContext, out: AudioNode, t0: number, track: Track = () => {}) {
  const at = (beat: number) => t0 + beat * BEAT;
  PROG.forEach((ch, bar) => {
    const b = bar * 4;
    pad(c, out, at(b), ch.pad, 4 * BEAT, 0.03, track);
    HARP.forEach((n, k) => pluck(c, out, at(b + k * 0.5), ch.pad[n] + 12, 0.2, track));
    bass(c, out, at(b), ch.root, 1.4 * BEAT, 0.5, track);
    bass(c, out, at(b + 1.5), ch.root + 12, 0.45 * BEAT, 0.3, track);
    bass(c, out, at(b + 2), ch.root + 7, 0.9 * BEAT, 0.4, track);
    bass(c, out, at(b + 3), ch.root, 0.9 * BEAT, 0.4, track);
    kick(c, out, at(b), 0.8, track);
    kick(c, out, at(b + 2), 0.6, track);
    noiseHit(c, out, at(b + 1), 'bandpass', 1800, 0.06, 0.12, track);
    noiseHit(c, out, at(b + 3), 'bandpass', 1800, 0.06, 0.12, track);
    for (let k = 0; k < 8; k++) noiseHit(c, out, at(b + k * 0.5), 'highpass', 7000, k % 2 ? 0.025 : 0.05, 0.04, track);
  });
  for (const [bar, beat, midi, dur] of MELODY) bell(c, out, at(bar * 4 + beat), midi, 0.22, dur * BEAT, track);
}

/** Kompresor kecil agar puncak instrumen tidak terpotong dan tidak menutupi efek suara */
export function createMusicBus(c: BaseAudioContext) {
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -24;
  comp.knee.value = 12;
  comp.ratio.value = 4;
  comp.attack.value = 0.01;
  comp.release.value = 0.25;
  return comp;
}

let musicBus: DynamicsCompressorNode | null = null;
let loopAt = 0;
const live = new Set<AudioScheduledSourceNode>();

function startSynth(c: AudioContext) {
  if (musicTimer != null) return;
  if (!musicBus) {
    musicBus = createMusicBus(c);
    musicBus.connect(musicGain!);
  }
  loopAt = c.currentTime + 0.2;
  const keep: Track = (n) => {
    live.add(n);
    n.onended = () => live.delete(n);
  };
  const fill = () => {
    // Jadwalkan putaran berikutnya sebelum habis; setiap putaran ±23 detik
    while (loopAt < c.currentTime + 3) {
      scheduleScore(c, musicBus!, loopAt, keep);
      loopAt += LOOP_SEC;
    }
  };
  fill();
  musicTimer = window.setInterval(fill, 1000);
}

function stopSynth() {
  if (musicTimer != null) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
  live.forEach((n) => {
    try {
      n.stop();
    } catch {
      /* sudah berhenti */
    }
  });
  live.clear();
}

/* ---- Mars Bela Negara (piano) ----
   File MP3 berisi tepat satu putaran (MARS_LOOP_SEC) ditambah ±1 detik lanjutan
   lagu. Gema akhir lagu sudah terekam di awal file, jadi putaran-putaran
   disambung tanpa jeda: putaran berikutnya dijadwalkan presisi-sampel lewat
   Web Audio, dengan silang-pudar sangat singkat pada bunyi yang identik.
   Jika dekode gagal, dipakai elemen <audio> (loop biasa) sebagai cadangan. */
const MARS_TRIM = 0.8;
const MARS_LOOP_SEC = 7114880 / 44100;
const XF_DELAY = 0.045; // lewati jeda awal dekoder MP3 (±25 md) sebelum menyambung
const XF = 0.04;
let marsBuf: AudioBuffer | null = null;
let marsLoad: Promise<AudioBuffer | null> | null = null;
let marsUseElement = false;
let marsToken = 0;
let marsPhase = 0;
type MarsSession = { out: GainNode; srcs: Set<AudioBufferSourceNode>; t0: number; next: number; timer: number };
let marsSess: MarsSession | null = null;
let retryArmed = false;
const marsFallbackVolume = () => {
  const p = getPrefs();
  return Math.min(1, (p.music ? p.musicVolume : 0) * 0.4 * MARS_TRIM * 2);
};

function loadMars(c: AudioContext) {
  if (!marsLoad) {
    marsLoad = fetch(marsUrl)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.arrayBuffer();
      })
      .then(
        (ab) =>
          new Promise<AudioBuffer>((ok, err) => {
            const p = c.decodeAudioData(ab, ok, err) as Promise<AudioBuffer> | undefined;
            p?.catch?.(() => {});
          }),
      )
      .then((b) => (marsBuf = b))
      .catch(() => {
        marsUseElement = true;
        return null;
      });
  }
  return marsLoad;
}

/** Jadwalkan satu putaran mulai `at` dari posisi `offset`; kembalikan waktu awal putaran berikutnya */
function marsIter(s: Pick<MarsSession, 'out' | 'srcs'>, buf: AudioBuffer, at: number, offset: number, fade: 'soft' | 'join') {
  const c = s.out.context;
  const src = c.createBufferSource();
  src.buffer = buf;
  const g = c.createGain();
  src.connect(g);
  g.connect(s.out);
  const gp = g.gain;
  gp.setValueAtTime(0, at);
  if (fade === 'soft') gp.linearRampToValueAtTime(1, at + 0.8);
  else {
    gp.setValueAtTime(0, at + XF_DELAY);
    gp.linearRampToValueAtTime(1, at + XF_DELAY + XF);
  }
  const next = at + (MARS_LOOP_SEC - offset);
  gp.setValueAtTime(1, next + XF_DELAY);
  gp.linearRampToValueAtTime(0, next + XF_DELAY + XF);
  src.start(at, offset);
  src.stop(next + XF_DELAY + XF + 0.05);
  s.srcs.add(src);
  src.onended = () => {
    s.srcs.delete(src);
    g.disconnect();
  };
  return next;
}

/** Untuk uji sambungan secara offline (OfflineAudioContext) */
export const marsLoopInternals = { LOOP_SEC: MARS_LOOP_SEC, iter: marsIter };

function startMarsBuffer(c: AudioContext, buf: AudioBuffer) {
  const out = c.createGain();
  out.gain.value = MARS_TRIM;
  out.connect(musicGain!);
  // Lanjutkan dari posisi terakhir (mis. setelah tab disembunyikan)
  const offset = marsPhase > MARS_LOOP_SEC - 3 ? 0 : marsPhase;
  const at = c.currentTime + 0.06;
  const s: MarsSession = { out, srcs: new Set(), t0: at - offset, next: 0, timer: 0 };
  s.next = marsIter(s, buf, at, offset, 'soft');
  const fill = () => {
    while (s.next < c.currentTime + 4) s.next = marsIter(s, buf, s.next, 0, 'join');
  };
  s.timer = window.setInterval(fill, 1000);
  marsSess = s;
}

function stopMarsBuffer() {
  const s = marsSess;
  if (!s) return;
  marsSess = null;
  clearInterval(s.timer);
  const c = s.out.context;
  marsPhase = (((c.currentTime - s.t0) % MARS_LOOP_SEC) + MARS_LOOP_SEC) % MARS_LOOP_SEC;
  s.out.gain.setTargetAtTime(0, c.currentTime, 0.08);
  const stopAt = c.currentTime + 0.5;
  s.srcs.forEach((src) => {
    try {
      src.stop(stopAt);
    } catch {
      /* peramban lama: cukup diputus di bawah */
    }
  });
  window.setTimeout(() => s.out.disconnect(), 700);
}

function marsElement(c: AudioContext) {
  if (!marsEl) {
    marsEl = new Audio(marsUrl);
    marsEl.loop = true;
    marsEl.preload = 'auto';
    try {
      const trim = c.createGain();
      trim.gain.value = MARS_TRIM;
      c.createMediaElementSource(marsEl).connect(trim).connect(musicGain!);
      marsRouted = true;
    } catch {
      marsRouted = false;
    }
  }
  if (!marsRouted) marsEl.volume = marsFallbackVolume();
  return marsEl;
}

function playMarsElement(c: AudioContext) {
  const el = marsElement(c);
  el.play().catch(() => {
    // Diblokir kebijakan autoplay: coba lagi pada sentuhan/tombol berikutnya
    if (retryArmed) return;
    retryArmed = true;
    const again = () => {
      retryArmed = false;
      window.removeEventListener('pointerdown', again, true);
      window.removeEventListener('keydown', again, true);
      if (playing === 'mars' && !document.hidden) playMars();
    };
    window.addEventListener('pointerdown', again, true);
    window.addEventListener('keydown', again, true);
  });
}

function playMars() {
  const c = ac();
  if (!c) return;
  if (marsUseElement) return playMarsElement(c);
  if (marsBuf) {
    if (!marsSess) startMarsBuffer(c, marsBuf);
    return;
  }
  const token = ++marsToken;
  loadMars(c).then((b) => {
    if (token !== marsToken || playing !== 'mars' || document.hidden || marsSess) return;
    if (b) startMarsBuffer(c, b);
    else playMarsElement(c);
  });
}

function pauseMars() {
  marsToken++;
  stopMarsBuffer();
  marsEl?.pause();
}

let playing: MusicTrack | null = null;

export function startMusic() {
  const c = ac();
  if (!c) return;
  const want = getPrefs().musicTrack === 'orisinal' ? 'orisinal' : 'mars';
  if (playing === want) return;
  stopMusic();
  playing = want;
  if (want === 'mars') playMars();
  else startSynth(c);
}

export function stopMusic() {
  stopSynth();
  pauseMars();
  playing = null;
}

/* Hentikan musik saat tab disembunyikan, lanjutkan dari posisi yang sama saat kembali */
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (playing !== 'mars') return;
    if (document.hidden) pauseMars();
    else playMars();
  });
}

/* ---- Irama dansa lobby ----
   Ketukan funk orisinal bergaya funk Brasil (pola perkusi "tamborzão" yang disinkop,
   bas 808, dan melodi cowbell khas phonk) — disintesis, bukan lagu tren aslinya. */
export const DANCE_BPM = 130;
export const DANCE_BEATS = 28;
let danceBeat: { out: GainNode; srcs: AudioScheduledSourceNode[]; timer: number; t0: number } | null = null;

/** Posisi ketukan irama dansa menurut jam audio (null bila irama tidak diputar) */
export function danceBeatPos(): number | null {
  if (!danceBeat || !ctx || ctx.state !== 'running') return null;
  const lat = (ctx as AudioContext & { outputLatency?: number }).outputLatency || ctx.baseLatency || 0;
  return (ctx.currentTime - danceBeat.t0 - lat) * (DANCE_BPM / 60);
}

function setDuck(d: number) {
  duck = d;
  if (!ctx || !musicGain) return;
  const p = getPrefs();
  const now = ctx.currentTime;
  musicGain.gain.cancelScheduledValues(now);
  musicGain.gain.setValueAtTime(musicGain.gain.value, now);
  musicGain.gain.setTargetAtTime((p.music ? p.musicVolume * 0.4 : 0) * d, now, 0.12);
}

/**
 * Jadwalkan irama dansa pada konteks audio mana pun (juga OfflineAudioContext untuk pratinjau).
 * Mengembalikan sumber bunyi agar bisa dihentikan.
 */
export function scheduleDanceBeat(c: BaseAudioContext, out: AudioNode, t0: number, beats: number) {
  const srcs: AudioScheduledSourceNode[] = [];
  const step = 60 / DANCE_BPM / 4; // 1/16
  const nbuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.6), c.sampleRate);
  const nd = nbuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  const env = (at: number, dur: number, vol: number, attack = 0.004) => {
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g.connect(out);
    return g;
  };
  const osc = (type: OscillatorType, f: number, at: number, dur: number, vol: number, glideTo?: number, dest?: AudioNode) => {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, at + Math.min(dur, 0.09));
    o.connect(dest ?? env(at, dur, vol));
    o.start(at);
    o.stop(at + dur + 0.02);
    srcs.push(o);
  };
  const nz = (at: number, dur: number, vol: number, type: BiquadFilterType, freq: number, q = 0.8) => {
    const s = c.createBufferSource();
    s.buffer = nbuf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    s.connect(f).connect(env(at, dur, vol, 0.002));
    s.start(at, Math.random() * 0.3, dur + 0.02);
    srcs.push(s);
  };
  const kick = (at: number) => osc('sine', 160, at, 0.2, 0.9, 52);
  const bass = (at: number, f: number, dur = 0.32) => osc('sine', f * 1.03, at, dur, 0.55, f);
  const clap = (at: number) => {
    nz(at, 0.13, 0.55, 'bandpass', 1500);
    nz(at + 0.014, 0.1, 0.4, 'bandpass', 2300, 1.2);
  };
  const tom = (at: number, f: number) => osc('sine', f, at, 0.14, 0.42, f * 0.62);
  const hat = (at: number, v: number) => nz(at, 0.035, v, 'highpass', 7500, 0.7);
  const bell = (at: number, f: number) => {
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = f * 1.25;
    bp.Q.value = 3;
    bp.connect(env(at, 0.17, 0.2, 0.002));
    osc('square', f, at, 0.17, 0, undefined, bp);
    osc('square', f * 1.48, at, 0.17, 0, undefined, bp);
  };
  const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);
  // melodi cowbell orisinal (A minor), dua frasa bergantian
  const BELL: [number, number][][] = [
    [[0, 69], [3, 69], [6, 72], [8, 69], [10, 67], [12, 64], [14, 67]],
    [[0, 69], [3, 69], [6, 72], [8, 74], [10, 72], [12, 69], [14, 67]],
  ];
  const ROOT = [45, 45, 41, 43]; // A, A, F, G (bas per birama)
  const bars = Math.ceil(beats / 4);
  for (let bar = 0; bar < bars; bar++) {
    const b0 = t0 + bar * 16 * step;
    const at = (i: number) => b0 + i * step;
    if (bar === bars - 1) {
      // birama penutup: hentakan untuk lompatan lalu pose
      kick(at(0));
      bass(at(0), midi(33), 0.7);
      nz(at(0), 0.9, 0.3, 'highpass', 5000, 0.5);
      bell(at(0), midi(81));
      bell(at(0), midi(76));
      kick(at(4));
      clap(at(4));
      bass(at(4), midi(33), 0.5);
      bell(at(4), midi(81));
      continue;
    }
    const root = midi(ROOT[bar % 4]);
    for (const i of [0, 3, 6, 10]) {
      kick(at(i));
      bass(at(i), root);
    }
    for (const i of [4, 12]) clap(at(i));
    for (const i of [2, 7, 9, 14]) tom(at(i), i % 7 === 0 ? 210 : 165);
    for (let i = 1; i < 16; i += 2) hat(at(i), i % 4 === 3 ? 0.22 : 0.14);
    for (const [i, n] of BELL[bar % 2]) bell(at(i), midi(n));
  }
  return srcs;
}

export function startDanceBeat(beats: number) {
  stopDanceBeat();
  const c = ac();
  if (!c || !sfxGain || !getPrefs().sfx) return;
  const out = c.createGain();
  out.gain.value = 1.3;
  out.connect(sfxGain);
  const t0 = c.currentTime + 0.04;
  const srcs = scheduleDanceBeat(c, out, t0, beats);
  if (getPrefs().music) setDuck(0.22);
  const dur = beats * (60 / DANCE_BPM);
  const timer = window.setTimeout(() => stopDanceBeat(), (dur + 0.9) * 1000);
  danceBeat = { out, srcs, timer, t0 };
}

export function stopDanceBeat() {
  const d = danceBeat;
  if (!d) return;
  danceBeat = null;
  clearTimeout(d.timer);
  setDuck(1);
  if (!ctx) return;
  const now = ctx.currentTime;
  d.out.gain.setTargetAtTime(0, now, 0.04);
  d.srcs.forEach((s) => {
    try {
      s.stop(now + 0.2);
    } catch {
      /* sudah berhenti */
    }
  });
  window.setTimeout(() => d.out.disconnect(), 400);
}

export function syncMusic() {
  applyVolumes();
  if (getPrefs().music) startMusic();
  else stopMusic();
}
