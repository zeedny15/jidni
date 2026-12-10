/**
 * Efek suara & musik latar disintesis langsung dengan Web Audio API —
 * tanpa file audio eksternal, ringan, dan berfungsi offline.
 */
import { getPrefs } from './prefs';

let ctx: AudioContext | null = null;
let sfxGain: GainNode | null = null;
let musicGain: GainNode | null = null;
let musicTimer: number | null = null;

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
  if (musicGain) musicGain.gain.value = p.music ? p.musicVolume * 0.22 : 0;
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

/* ---------- Musik latar ambient (progresi akor lembut) ---------- */
const CHORDS = [
  [220, 277.18, 329.63, 440], // A
  [185, 233.08, 277.18, 369.99], // F#m
  [146.83, 185, 220, 293.66], // D
  [164.81, 207.65, 246.94, 329.63], // E
];

function playChord(freqs: number[], when: number, dur: number) {
  const c = ctx!;
  for (const [i, f] of freqs.entries()) {
    const o = c.createOscillator();
    const g = c.createGain();
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    o.type = i === 0 ? 'triangle' : 'sine';
    o.frequency.value = f;
    o.detune.value = (Math.random() - 0.5) * 8;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(0.18, when + dur * 0.3);
    g.gain.linearRampToValueAtTime(0.0001, when + dur);
    o.connect(lp).connect(g).connect(musicGain!);
    o.start(when);
    o.stop(when + dur + 0.1);
  }
  // Arpeggio lembut di atas akor
  for (let k = 0; k < 4; k++) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.value = freqs[(k * 2 + 1) % freqs.length] * 2;
    const t = when + k * (dur / 4) + 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    o.connect(g).connect(musicGain!);
    o.start(t);
    o.stop(t + 1.5);
  }
}

export function startMusic() {
  const c = ac();
  if (!c || musicTimer != null) return;
  let i = 0;
  let next = c.currentTime + 0.1;
  const dur = 4.2;
  const schedule = () => {
    while (next < c.currentTime + 6) {
      playChord(CHORDS[i % CHORDS.length], next, dur);
      next += dur;
      i++;
    }
  };
  schedule();
  musicTimer = window.setInterval(schedule, 2000);
}

export function stopMusic() {
  if (musicTimer != null) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

export function syncMusic() {
  applyVolumes();
  if (getPrefs().music) startMusic();
  else stopMusic();
}
