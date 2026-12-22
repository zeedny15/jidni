import { rngFrom } from '../engine/tex'
export type RhythmId = 'nsr' | 'brady' | 'tachy' | 'af' | 'flutter' | 'svt' | 'vt' | 'vf' | 'avb1' | 'avb2a' | 'avb2b' | 'avb3' | 'stemi' | 'nstemi'
export const RHYTHMS: Record<RhythmId, { name: string; hr: number; clue: string; why: string }> = {
  nsr: { name: 'Irama sinus normal', hr: 72, clue: 'P sebelum tiap QRS, PR 0,12–0,20 s, RR teratur.', why: 'Impuls berasal dari nodus SA dengan laju 60–100 kali/menit dan dihantarkan normal lewat nodus AV.' },
  brady: { name: 'Sinus bradikardia', hr: 46, clue: 'Morfologi sinus, laju < 60 kali/menit.', why: 'Wajar pada atlet atau saat tidur; dapat juga karena obat (beta-blocker), hipotiroid, atau iskemia inferior.' },
  tachy: { name: 'Sinus takikardia', hr: 122, clue: 'P sinus tampak di depan setiap QRS, laju > 100.', why: 'Respons fisiologis terhadap demam, nyeri, hipovolemia, anemia, atau kecemasan. Cari penyebabnya.' },
  af: { name: 'Fibrilasi atrium', hr: 104, clue: 'RR ireguler tanpa pola, tidak ada gelombang P, garis dasar bergetar.', why: 'Aktivasi atrium kacau menghilangkan P; nodus AV meneruskan impuls secara acak. Risiko utama: stroke kardioemboli.' },
  flutter: { name: 'Atrial flutter', hr: 150, clue: 'Gelombang gigi gergaji ±300/menit, sering konduksi 2:1.', why: 'Sirkuit makro-reentry di atrium kanan. Laju ventrikel tepat ±150 teratur harus memunculkan curiga flutter 2:1.' },
  svt: { name: 'Takikardia supraventrikular (SVT)', hr: 184, clue: 'QRS sempit, sangat teratur, P tersembunyi.', why: 'Umumnya AVNRT: reentry di nodus AV. Manuver vagal dan adenosin memutus sirkuit pada pasien stabil.' },
  vt: { name: 'Takikardia ventrikular (VT)', hr: 176, clue: 'QRS lebar ≥ 0,12 s, teratur, disosiasi AV.', why: 'Fokus atau reentry di ventrikel. Takikardia QRS lebar dianggap VT sampai terbukti bukan.' },
  vf: { name: 'Fibrilasi ventrikel (VF)', hr: 0, clue: 'Gelombang kacau tanpa QRS yang dapat dikenali.', why: 'Tidak ada curah jantung: henti jantung. RJP dan defibrilasi segera menentukan keselamatan.' },
  avb1: { name: 'Blok AV derajat I', hr: 68, clue: 'PR memanjang > 0,20 s dan tetap, semua P diikuti QRS.', why: 'Hantaran nodus AV melambat tetapi tidak ada denyut yang hilang.' },
  avb2a: { name: 'Blok AV derajat II Mobitz I (Wenckebach)', hr: 74, clue: 'PR makin panjang lalu satu QRS hilang, siklus berulang.', why: 'Kelelahan progresif di nodus AV. Umumnya jinak.' },
  avb2b: { name: 'Blok AV derajat II Mobitz II', hr: 78, clue: 'PR tetap, tiba-tiba QRS hilang.', why: 'Kelainan di bawah nodus AV (His-Purkinje); dapat berubah menjadi blok total sehingga perlu evaluasi pacu jantung.' },
  avb3: { name: 'Blok AV derajat III (total)', hr: 38, clue: 'P dan QRS berjalan sendiri-sendiri, laju ventrikel lambat.', why: 'Tidak ada impuls atrium yang diteruskan; ventrikel hidup dari irama lolos. Umumnya memerlukan pacu jantung.' },
  stemi: { name: 'STEMI', hr: 92, clue: 'Elevasi segmen ST di sadapan yang bersebelahan.', why: 'Oklusi total arteri koroner menimbulkan cedera transmural. Target: reperfusi secepat mungkin.' },
  nstemi: { name: 'Iskemia / NSTEMI', hr: 88, clue: 'Depresi ST atau inversi T; troponin membedakan NSTEMI dari angina tidak stabil.', why: 'Oklusi parsial menimbulkan cedera subendokard.' },
}
interface Ev { t: number; k: 'P' | 'Q' | 'V'; a: number }
const g = (x: number, m: number, s: number) => { const d = (x - m) / s; return d > 5 || d < -5 ? 0 : Math.exp(-0.5 * d * d) }
export interface Lead { p: number; q: number; r: number; s: number; t: number; st: number }
export const LEAD_II: Lead = { p: 0.14, q: -0.07, r: 1.15, s: -0.18, t: 0.28, st: 0 }
/** Beat scheduler plus Gaussian waveform model; sample(t) is deterministic for a given seed. */
export class Ecg {
  private ev: Ev[] = []; private end = 0; private r: () => number; private n = 0; private pt = 0.2; private qt = 0.6
  constructor(public id: RhythmId, public hr = RHYTHMS[id].hr, seed = 5) { this.r = rngFrom(seed) }
  private extend(to: number) {
    const rr = 60 / Math.max(20, this.hr), id = this.id
    while (this.end < to) {
      const t = this.end
      if (id === 'af') { const x = rr * (0.62 + this.r() * 0.85); this.ev.push({ t: t + x, k: 'Q', a: 0.9 + this.r() * 0.2 }); this.end += x }
      else if (id === 'vt') { this.ev.push({ t: t + rr, k: 'V', a: 1 }); this.end += rr } else if (id === 'vf') this.end += 1
      else if (id === 'svt' || id === 'flutter') { this.ev.push({ t: t + rr, k: 'Q', a: 0.95 }); this.end += rr }
      else if (id === 'avb3') { const pp = 60 / 82; while (this.pt < t + 1) { this.ev.push({ t: this.pt, k: 'P', a: 1 }); this.pt += pp } while (this.qt < t + 1) { this.ev.push({ t: this.qt, k: 'Q', a: 1 }); this.qt += 60 / this.hr } this.end += 1 }
      else { const jit = id === 'nsr' || id === 'brady' ? 1 + Math.sin(t * 1.5) * 0.025 : 1, i = this.n++; let pr = 0.16, drop = false; if (id === 'avb1') pr = 0.32; if (id === 'avb2a') { const c = i % 4; pr = 0.18 + c * 0.09; drop = c === 3 } if (id === 'avb2b') { pr = 0.17; drop = i % 4 === 3 } this.ev.push({ t: t + 0.1, k: 'P', a: 1 }); if (!drop) this.ev.push({ t: t + 0.1 + pr, k: 'Q', a: 1 }); this.end += rr * jit }
    }
    if (this.ev.length > 160) this.ev = this.ev.filter((e) => e.t > to - 14)
  }
  /** Time of the most recent ventricular activation before t. */
  lastBeat(t: number) { this.extend(t + 1); let b = -1; for (const e of this.ev) if (e.k !== 'P' && e.t <= t && e.t > b) b = e.t; return b }
  sample(t: number, L: Lead = LEAD_II) {
    this.extend(t + 1.2); let v = 0; const id = this.id, qk = Math.min(1, Math.sqrt(60 / Math.max(40, this.hr)) * 1.05)
    if (id === 'vf') { const e = 0.75 + 0.25 * Math.sin(t * 0.9); return e * (0.42 * Math.sin(t * 27 + 2 * Math.sin(t * 3.1)) + 0.30 * Math.sin(t * 37.3 + 1.7 * Math.sin(t * 2.3)) + 0.2 * Math.sin(t * 19.1)) }
    if (id === 'af') v += 0.035 * Math.sin(t * 41 + 3 * Math.sin(t * 2.7)) + 0.03 * Math.sin(t * 53 + 2 * Math.sin(t * 3.9)); if (id === 'flutter') { const x = (t * 5) % 1; v += L.p * 1.7 * (x < 0.72 ? 0.5 - x / 0.72 : (x - 0.72) / 0.28 - 0.5) }
    for (const e of this.ev) { const x = t - e.t; if (x < -0.4 || x > 0.9) continue
      if (e.k === 'P') v += L.p * g(x, 0, 0.024) * e.a
      else if (e.k === 'V') v += 1.25 * g(x, 0, 0.045) - 0.95 * g(x, 0.13, 0.06) + 0.1 * g(x, -0.07, 0.03)
      else { v += e.a * (L.q * g(x, -0.030, 0.0085) + L.r * g(x, 0, 0.0115) + L.s * g(x, 0.028, 0.010)) + L.t * g(x, 0.27 * qk, 0.048 * qk) ; if (L.st) { const w = x < 0.045 ? 0 : x < 0.075 ? (x - 0.045) / 0.03 : x < 0.2 * qk ? 1 : Math.max(0, 1 - (x - 0.2 * qk) / (0.17 * qk)); v += L.st * w } } }
    return v + 0.006 * Math.sin(t * 311) + 0.012 * Math.sin(t * 1.7)
  }
}
const base: Record<string, Lead> = { I: { p: 0.09, q: -0.04, r: 0.7, s: -0.12, t: 0.2, st: 0 }, II: LEAD_II, III: { p: 0.06, q: -0.05, r: 0.5, s: -0.14, t: 0.12, st: 0 }, aVR: { p: -0.1, q: 0, r: -0.8, s: 0.12, t: -0.22, st: 0 }, aVL: { p: 0.03, q: -0.04, r: 0.3, s: -0.12, t: 0.08, st: 0 }, aVF: { p: 0.1, q: -0.05, r: 0.8, s: -0.15, t: 0.2, st: 0 }, V1: { p: 0.06, q: 0, r: 0.22, s: -0.95, t: -0.06, st: 0 }, V2: { p: 0.07, q: 0, r: 0.45, s: -1.25, t: 0.35, st: 0 }, V3: { p: 0.08, q: 0, r: 0.8, s: -0.85, t: 0.36, st: 0 }, V4: { p: 0.09, q: -0.05, r: 1.35, s: -0.5, t: 0.34, st: 0 }, V5: { p: 0.09, q: -0.07, r: 1.25, s: -0.25, t: 0.28, st: 0 }, V6: { p: 0.08, q: -0.07, r: 0.95, s: -0.1, t: 0.22, st: 0 } }
export const LEADS = ['I', 'aVR', 'V1', 'V4', 'II', 'aVL', 'V2', 'V5', 'III', 'aVF', 'V3', 'V6'] as const
export type Territory = 'none' | 'anterior' | 'inferior' | 'lateral' | 'subendo'
export const TERR: Record<Exclude<Territory, 'none'>, { name: string; art: string; st: Record<string, number> }> = {
  anterior: { name: 'Anterior', art: 'LAD (left anterior descending)', st: { V1: 0.16, V2: 0.36, V3: 0.42, V4: 0.34, II: -0.06, III: -0.12, aVF: -0.1 } },
  inferior: { name: 'Inferior', art: 'RCA (right coronary artery), sebagian kecil LCx', st: { II: 0.24, III: 0.32, aVF: 0.28, I: -0.12, aVL: -0.2 } },
  lateral: { name: 'Lateral', art: 'LCx (circumflex) atau cabang diagonal', st: { I: 0.2, aVL: 0.22, V5: 0.26, V6: 0.24, III: -0.14, aVF: -0.08 } },
  subendo: { name: 'Iskemia subendokard', art: 'Stenosis berat atau multipembuluh', st: { I: -0.08, II: -0.12, V3: -0.12, V4: -0.18, V5: -0.2, V6: -0.16, aVR: 0.12 } },
}
export function leadOf(n: string, terr: Territory = 'none'): Lead { const b = { ...base[n] }; if (terr !== 'none') { const s = TERR[terr].st[n]; if (s) { b.st = s; if (s > 0.1) { b.t += s * 0.6; b.s *= 0.4 } if (terr === 'subendo') b.t *= 0.35 } } return b }
/** Standard 25 mm/s, 10 mm/mV paper trace. */
export function drawStrip(c: CanvasRenderingContext2D, e: Ecg, L: Lead, x: number, y: number, w: number, h: number, t0: number, pxs: number, mv: number, col: string, lw = 1.6) { c.strokeStyle = col; c.lineWidth = lw; c.lineJoin = 'round'; c.beginPath(); const st = Math.max(0.5, 1.2); for (let i = 0; i <= w; i += st) { const v = e.sample(t0 + i / pxs, L), py = y + h / 2 - v * mv; i ? c.lineTo(x + i, py) : c.moveTo(x, py) } c.stroke() }
export function drawPaper(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, mm: number) { c.fillStyle = '#fdf1ea'; c.fillRect(x, y, w, h); for (const [s, a] of [[1, 0.22], [5, 0.55]]) { c.strokeStyle = `rgba(222,120,110,${a})`; c.lineWidth = s === 5 ? 1 : 0.6; c.beginPath(); for (let i = 0; i <= w; i += mm * s) { c.moveTo(x + i, y); c.lineTo(x + i, y + h) } for (let i = 0; i <= h; i += mm * s) { c.moveTo(x, y + i); c.lineTo(x + w, y + i) } c.stroke() } }
