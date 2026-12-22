/**
 * Mesin fisiologi respirasi (model edukasi).
 * Satuan: volume mL, tekanan cmH2O, aliran L/detik, waktu detik kecuali disebut lain.
 *
 * Penyederhanaan: paru satu kompartemen, compliance linier di sekitar volume tidal,
 * ekspirasi paksa mengikuti teori equal-pressure-point (Vmaks = Pel / R hulu).
 */
import { satO2, alveolarPO2, o2Content, pao2FromShunt } from "./gas";

export interface Lung {
  rr: number; vt: number; irv: number; erv: number; rv: number;
  vd: number; cl: number; raw: number; co: number; fio2: number;
  /** fraksi pintas + ketidakcocokan V/Q setara (0..1) */
  shunt: number;
  /** pengali resistensi saat ekspirasi (kolaps jalan napas dinamis) */
  rexp: number;
}
export const CW = 200; // compliance dinding dada, mL/cmH2O (nilai acuan dewasa)
export const RAW_REF = 1.5;
export const PB = 760, PH2O = 47, VCO2 = 200, VO2 = 250, HB = 15;

export const minuteVent = (rr: number, vt: number) => (rr * vt) / 1000;
export const alveolarVent = (rr: number, vt: number, vd: number) => (rr * Math.max(0, vt - vd)) / 1000;
export const compliance = (dV: number, dP: number) => dV / dP;
export const resistance = (dP: number, flow: number) => dP / flow;

export function volumes(p: Lung) {
  const vc = p.irv + p.vt + p.erv;
  return { vc, tlc: vc + p.rv, frc: p.erv + p.rv, ic: p.irv + p.vt };
}
export const crs = (p: Lung) => 1 / (1 / p.cl + 1 / CW);

export interface Sample { t: number; v: number; flow: number; ppl: number; palv: number }
export interface Cycle { samples: Sample[]; T: number; ti: number; te: number; tau: number; trapped: number; wob: number; wobMin: number }

/** Satu siklus napas tenang: inspirasi aktif sinusoidal, ekspirasi pasif eksponensial. */
export function tidalCycle(p: Lung, n = 240): Cycle {
  const T = 60 / p.rr, ti = T * 0.4, te = T - ti;
  const tau = Math.max(0.28, (crs(p) / 1000) * p.raw * p.rexp * 1.6);
  const e = Math.exp(-te / tau);
  const trapped = Math.min((p.vt * e) / (1 - e), Math.max(0, p.irv));
  const a = 0.09; // waktu awal ekspirasi (pengereman otot inspirasi)
  const raw: number[] = [];
  let acc = 0;
  const nE = Math.round(n * 0.6), nI = n - nE, dt = te / nE;
  for (let i = 0; i <= nE; i++) { const t = i * dt; raw.push(acc); acc += (1 - Math.exp(-(t + dt / 2) / a)) * Math.exp(-(t + dt / 2) / tau) * dt; }
  const total = raw[nE];
  const samples: Sample[] = [];
  const base = trapped;
  const P0 = -5;
  const push = (t: number, vIn: number, flow: number) => {
    const v = base + vIn;
    const R = flow < 0 ? p.raw * p.rexp : p.raw;
    const palv = -R * flow;
    samples.push({ t, v, flow, palv, ppl: P0 - v / p.cl + palv });
  };
  for (let i = 0; i < nI; i++) { const t = (i / nI) * ti; push(t, (p.vt * (1 - Math.cos((Math.PI * t) / ti))) / 2, ((p.vt / 1000) * Math.PI * Math.sin((Math.PI * t) / ti)) / (2 * ti)); }
  for (let i = 0; i <= nE; i++) { const t = i * dt; push(ti + t, p.vt * (1 - raw[i] / total), (-(p.vt / 1000) * (1 - Math.exp(-t / a)) * Math.exp(-t / tau)) / total); }
  // Kerja napas inspirasi (J per napas): elastik + resistif. 1 cmH2O.L = 0,098 J
  let wob = 0;
  for (let i = 1; i < nI; i++) { const s = samples[i], q = samples[i - 1]; wob += ((P0 - s.ppl + (P0 - q.ppl)) / 2) * ((s.v - q.v) / 1000); }
  wob *= 0.098;
  return { samples, T, ti, te, tau, trapped, wob, wobMin: wob * p.rr };
}

export function sampleAt(c: Cycle, t: number): Sample {
  const x = ((t % c.T) + c.T) % c.T, s = c.samples;
  let lo = 0, hi = s.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m].t <= x) lo = m; else hi = m; }
  const a = s[lo], b = s[hi], k = b.t > a.t ? Math.min(1, Math.max(0, (x - a.t) / (b.t - a.t))) : 0, L = (u: number, w: number) => u + (w - u) * k;
  return { t: x, v: L(a.v, b.v), flow: L(a.flow, b.flow), ppl: L(a.ppl, b.ppl), palv: L(a.palv, b.palv) };
}

export interface Forced { vt: { t: number; v: number }[]; fv: { v: number; f: number }[]; insp: { v: number; f: number }[]; fvc: number; fev1: number; ratio: number; pef: number; fef2575: number }
/** Manuver ekspirasi paksa. v = volume yang sudah dihembuskan (L). */
export function forced(p: Lung): Forced {
  const { vc } = volumes(p), FVC = vc / 1000;
  const obs = p.raw / RAW_REF;
  const Rus = RAW_REF * 1.6 * obs ** 0.6 * p.rexp ** 0.4 * (4.7 / Math.max(1, FVC)) ** 0.7; // resistensi segmen hulu; paru kecil punya jalan napas lebih sempit
  const alpha = 0.15 + 0.2 * Math.max(0, Math.log2(obs * p.rexp ** 0.5));
  const burst = 2.6 * Math.min(1, Math.max(0, Math.log2(obs * p.rexp ** 0.5))); // transien awal sebelum jalan napas kolaps
  const effort = 11.5 * Math.min(1, 0.45 + FVC / 9);
  const dt = 0.005, vt = [{ t: 0, v: 0 }], fv = [{ v: 0, f: 0 }];
  let out = 0, pef = 0, fev1 = 0, t = 0, t25 = 0, t75 = 0;
  for (let i = 1; i < 15 / dt; i++) {
    t = i * dt;
    const x = Math.max(0, 1 - out / FVC);
    const pel = (x * vc) / p.cl + 1.2 * x;
    const vmax = (pel / Rus) * x ** alpha;
    const f = Math.min(effort * (1 - Math.exp(-t / 0.045)), vmax + burst * Math.exp(-t / 0.09));
    out += f * dt;
    pef = Math.max(pef, f);
    if (!fev1 && t >= 1) fev1 = out;
    if (!t25 && out >= 0.25 * FVC) t25 = t;
    if (!t75 && out >= 0.75 * FVC) t75 = t;
    if (i % 6 === 0 || t < 0.25) { vt.push({ t, v: out }); fv.push({ v: out, f }); }
    if (t > 6 && f < 0.025) break;
    if (f < 0.004) break;
  }
  const fvc = out;
  while (t < 6) { t += 0.05; vt.push({ t, v: out }); }
  if (!fev1) fev1 = out;
  const pif = 6.2 * obs ** -0.25 * Math.min(1, 0.4 + FVC / 8);
  const insp = Array.from({ length: 41 }, (_, i) => { const u = i / 40; return { v: fvc * (1 - u), f: -pif * Math.sin(Math.PI * u) ** 0.75 }; });
  return { vt, fv, insp, fvc, fev1, ratio: fev1 / fvc, pef, fef2575: t75 > t25 ? (0.5 * FVC) / (t75 - t25) : 0 };
}

export function gases(p: Lung) {
  const va = alveolarVent(p.rr, p.vt, p.vd);
  const paco2 = va > 0 ? Math.min(150, (0.863 * VCO2) / va) : 150;
  const pAo2 = Math.max(20, alveolarPO2(p.fio2, paco2));
  const pao2 = pao2FromShunt(pAo2, p.shunt, p.co);
  const ph = 6.1 + Math.log10(24 / (0.0307 * paco2)); // akut, tanpa kompensasi ginjal
  const sao2 = satO2(pao2, ph, paco2);
  const cao2 = o2Content(pao2, sao2, HB);
  return { va, ve: minuteVent(p.rr, p.vt), paco2, pAo2, pao2, sao2, ph, cao2, do2: cao2 * p.co * 10, aa: pAo2 - pao2, vq: va / (p.co * (1 - p.shunt)) };
}

export type PresetId = "normal" | "obstruktif" | "restriktif" | "asma" | "ppok" | "fibrosis" | "emfisema";
export interface Preset { id: PresetId; name: string; lung: Lung; mech: string; changes: string[]; curve: string; href?: string }
const N: Lung = { rr: 12, vt: 500, irv: 3000, erv: 1100, rv: 1200, vd: 150, cl: 200, raw: 1.5, co: 5, fio2: 0.21, shunt: 0.02, rexp: 1 };
export const NORMAL = N;
export const PRESETS: Preset[] = [
  { id: "normal", name: "Paru normal", lung: N, mech: "Dewasa muda sehat saat istirahat. Nilai acuan umum: TLC sekitar 6 L, compliance paru 200 mL/cmH₂O, resistensi jalan napas 1–2 cmH₂O/(L/detik).", changes: ["Konstanta waktu pendek, sehingga ekspirasi selesai jauh sebelum napas berikutnya", "FEV₁/FVC sekitar 0,8", "Kerja napas saat istirahat sangat kecil"], curve: "Kurva aliran-volume naik cepat ke puncak lalu turun hampir lurus." },
  { id: "obstruktif", name: "Obstruktif (umum)", lung: { ...N, rr: 16, vt: 480, irv: 2090, erv: 950, rv: 2300, vd: 190, cl: 210, raw: 4.2, shunt: 0.12, rexp: 1.4 }, mech: "Masalah utamanya aliran keluar. Resistensi jalan napas naik, udara terperangkap, dan volume residu bertambah.", changes: ["FEV₁ turun lebih banyak daripada FVC, sehingga rasionya rendah", "RV dan FRC naik karena *air trapping*", "Ekspirasi memanjang"], curve: "Lengan ekspirasi kurva aliran-volume cekung ke dalam (*scooped*)." },
  { id: "restriktif", name: "Restriktif (umum)", lung: { ...N, rr: 20, vt: 380, irv: 1450, erv: 650, rv: 850, vd: 140, cl: 100, raw: 1.5, shunt: 0.06 }, mech: "Masalah utamanya pengembangan. Semua volume paru mengecil, sedangkan jalan napas relatif bebas.", changes: ["TLC turun, dan itulah penentu diagnosis restriksi", "FEV₁/FVC normal atau meningkat", "Napas cepat dangkal untuk menekan kerja elastik"], curve: "Kurva aliran-volume bentuknya normal tetapi kecil dan sempit." },
  { id: "asma", name: "Asma (serangan)", lung: { ...N, rr: 22, vt: 430, irv: 1550, erv: 1050, rv: 2350, vd: 180, cl: 200, raw: 6.5, shunt: 0.2, rexp: 1.5 }, mech: "Bronkokonstriksi, edema mukosa, dan mukus menyempitkan jalan napas. Penyempitan ini dapat pulih, spontan atau setelah bronkodilator.", changes: ["Resistensi melonjak, compliance paru tidak banyak berubah", "Hiperinflasi dinamis bila frekuensi napas tinggi", "Rasio V/Q rendah pada daerah yang tersumbat menimbulkan hipoksemia"], curve: "Pola obstruktif yang membaik nyata setelah bronkodilator.", href: "/pustaka/asma" },
  { id: "ppok", name: "PPOK", lung: { ...N, rr: 18, vt: 450, irv: 1500, erv: 850, rv: 3000, vd: 230, cl: 260, raw: 5.5, shunt: 0.2, rexp: 1.8 }, mech: "Gabungan penyakit saluran napas kecil dan destruksi parenkim. Obstruksinya menetap.", changes: ["FEV₁/FVC pascabronkodilator kurang dari 0,70", "Kolaps jalan napas dinamis saat ekspirasi", "Ruang rugi dan ketidakcocokan V/Q bertambah"], curve: "Lengan ekspirasi cekung dalam dengan aliran akhir ekspirasi sangat rendah.", href: "/pustaka/ppok" },
  { id: "fibrosis", name: "Fibrosis paru", lung: { ...N, rr: 26, vt: 330, irv: 1050, erv: 550, rv: 800, vd: 140, cl: 60, raw: 1.3, shunt: 0.17 }, mech: "Jaringan ikat menebalkan interstisium. Paru kaku sehingga dibutuhkan tekanan lebih besar untuk volume yang sama.", changes: ["Compliance turun tajam dan loop tekanan-volume menjadi landai", "Kerja elastik mendominasi", "Kapasitas difusi (DLCO) turun, hipoksemia memburuk saat aktivitas"], curve: "Volume kecil dengan aliran relatif tinggi terhadap volumenya.", href: "/pustaka/fibrosis-paru" },
  { id: "emfisema", name: "Emfisema", lung: { ...N, rr: 18, vt: 500, irv: 1300, erv: 900, rv: 3700, vd: 230, cl: 400, raw: 4, shunt: 0.08, rexp: 2.4 }, mech: "Dinding alveolus rusak, sehingga daya rekoil elastik dan tarikan radial yang menjaga jalan napas kecil tetap terbuka ikut hilang.", changes: ["Compliance naik: paru mudah mengembang, sulit mengempis", "TLC dan RV naik, diafragma mendatar", "Luas permukaan difusi berkurang sehingga DLCO turun"], curve: "Aliran turun mendadak setelah puncak karena jalan napas kolaps.", href: "/pustaka/ppok" },
];
export const presetOf = (id: string) => PRESETS.find((p) => p.id === id) ?? PRESETS[0];
