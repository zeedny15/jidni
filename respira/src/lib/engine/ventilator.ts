/**
 * Mesin ventilator edukasi: satu kompartemen, persamaan gerak
 *   Paw + Pmus = V/C + R x aliran + PEEP
 * Bukan perangkat lunak kendali ventilator dan tidak boleh dihubungkan ke alat medis.
 */
import { alveolarPO2, pao2FromShunt, satO2 } from "./gas";

export type Mode = "VC" | "PC" | "SIMV" | "PSV" | "CPAP" | "BiPAP";
export interface Setting { mode: Mode; vt: number; rr: number; fio2: number; peep: number; pinsp: number; ti: number; trigger: number; ps: number; pause: number }
export interface Patient { c: number; r: number; rexp: number; effort: number; rate: number; shunt: number; recruit: number; vd: number; pbw: number; /** tekanan penutupan jalan napas saat ekspirasi (cmH2O), untuk keterbatasan aliran pada PPOK */ pcrit?: number }
export type Phase = "I" | "P" | "E";
export interface Point { t: number; p: number; f: number; v: number; phase: Phase; kind: "wajib" | "spontan"; trig: boolean }
export interface Breath { kind: "wajib" | "spontan"; triggered: boolean; pip: number; pplat: number; peepTot: number; autoPeep: number; vti: number; vte: number; dp: number; ti: number; te: number }

export const MODES: { id: Mode; name: string; short: string; desc: string; how: string; watch: string }[] = [
  { id: "VC", name: "Volume Control", short: "VC", desc: "Ventilator memberikan volume tidal yang ditetapkan pada setiap napas dengan aliran konstan.", how: "Variabel kendali: aliran dan volume. Tekanan jalan napas adalah hasilnya, dan naik bila resistensi naik atau compliance turun.", watch: "Pantau tekanan puncak dan tekanan plateau." },
  { id: "PC", name: "Pressure Control", short: "PC", desc: "Ventilator menahan tekanan inspirasi tetap selama waktu inspirasi.", how: "Variabel kendali: tekanan. Volume tidal adalah hasilnya, dan turun bila compliance memburuk. Aliran berbentuk melandai (*decelerating*).", watch: "Pantau volume tidal ekspirasi dan ventilasi semenit." },
  { id: "SIMV", name: "Synchronized Intermittent Mandatory Ventilation", short: "SIMV", desc: "Napas wajib berjumlah tetap yang diselaraskan dengan usaha pasien. Di antaranya pasien boleh bernapas spontan.", how: "Napas wajib memakai volume yang ditetapkan. Napas spontan dibantu *pressure support*.", watch: "Pantau kerja napas pada napas spontan." },
  { id: "PSV", name: "Pressure Support Ventilation", short: "PSV", desc: "Setiap napas dipicu pasien lalu didukung tekanan sampai aliran turun ke 25% dari puncaknya.", how: "Pasien menentukan frekuensi, waktu inspirasi, dan sebagian volume. Butuh pusat napas yang utuh.", watch: "Pantau apnea. Simulator memberi napas cadangan bila tidak ada usaha selama 15 detik." },
  { id: "CPAP", name: "Continuous Positive Airway Pressure", short: "CPAP", desc: "Tekanan positif yang sama pada inspirasi dan ekspirasi. Tidak ada bantuan inspirasi.", how: "Seluruh kerja napas dilakukan pasien. Manfaatnya menjaga alveolus dan jalan napas tetap terbuka.", watch: "Tanpa usaha napas, tidak ada ventilasi." },
  { id: "BiPAP", name: "Bilevel Positive Airway Pressure", short: "BiPAP", desc: "Dua tingkat tekanan, IPAP saat inspirasi dan EPAP saat ekspirasi. Lazim diberikan noninvasif lewat masker.", how: "Selisih IPAP dan EPAP menentukan bantuan ventilasi. EPAP bekerja seperti PEEP. Frekuensi cadangan aktif bila pasien tidak memicu.", watch: "Pantau kebocoran masker, kesadaran, dan risiko aspirasi pada pasien nyata." },
];

export const DEFAULT_SET: Setting = { mode: "VC", vt: 420, rr: 14, fio2: 0.4, peep: 5, pinsp: 14, ti: 1, trigger: 2, ps: 10, pause: 0.2 };
export interface VentCase { id: string; name: string; pt: Patient; set: Partial<Setting>; story: string; learn: string[]; href?: string }
const base: Patient = { c: 55, r: 10, rexp: 1, effort: 0, rate: 0, shunt: 0.05, recruit: 0, vd: 150, pbw: 65 };
export const CASES: VentCase[] = [
  { id: "normal", name: "Paru normal", pt: base, set: { mode: "VC", vt: 420, rr: 14, peep: 5, fio2: 0.4, ti: 1 }, story: "Dewasa dengan berat badan prediksi 65 kg, terintubasi untuk pembedahan, tanpa penyakit paru.", learn: ["Selisih tekanan puncak dan plateau kecil, sekitar sebesar R × aliran.", "Aliran ekspirasi kembali ke nol jauh sebelum napas berikutnya, jadi tidak ada auto-PEEP."] },
  { id: "obstruktif", name: "Obstruksi berat (asma)", pt: { ...base, c: 60, r: 28, rexp: 1.5, shunt: 0.12, vd: 190 }, set: { mode: "VC", vt: 420, rr: 20, peep: 0, fio2: 0.5, ti: 1 }, story: "Status asmatikus: resistensi sangat tinggi, compliance hampir normal.", learn: ["Tekanan puncak tinggi tetapi plateau jauh lebih rendah. Selisihnya adalah beban resistif.", "Turunkan frekuensi atau pendekkan waktu inspirasi. Lihat aliran ekspirasi akhirnya mencapai nol dan auto-PEEP menghilang."], href: "/pustaka/asma" },
  { id: "restriktif", name: "Restriktif (fibrosis)", pt: { ...base, c: 22, r: 9, shunt: 0.15 }, set: { mode: "VC", vt: 420, rr: 18, peep: 5, fio2: 0.5, ti: 0.9 }, story: "Paru kaku akibat fibrosis.", learn: ["Tekanan puncak dan plateau naik bersama, selisihnya tetap kecil.", "Kurangi volume tidal dan perhatikan *driving pressure* turun."], href: "/pustaka/fibrosis-paru" },
  { id: "ards", name: "ARDS", pt: { ...base, c: 26, r: 11, shunt: 0.38, recruit: 0.6, vd: 200 }, set: { mode: "VC", vt: 600, rr: 16, peep: 5, fio2: 0.6, ti: 1 }, story: "Edema dan kolaps alveolus luas. Pengaturan awal sengaja memakai volume tidal terlalu besar.", learn: ["Turunkan volume tidal menuju 4–8 mL/kg PBW dan plateau di bawah 30 cmH₂O.", "Naikkan PEEP bertahap: bila paru dapat direkrut, oksigenasi membaik.", "FiO₂ saja sedikit menolong karena masalahnya pintas (*shunt*)."], href: "/pustaka/ards" },
  { id: "ppok", name: "PPOK dengan usaha napas", pt: { ...base, c: 70, r: 18, rexp: 1, shunt: 0.12, vd: 170, effort: 8, rate: 22, pcrit: 8 }, set: { mode: "PSV", vt: 420, rr: 12, peep: 3, ps: 14, fio2: 0.35, ti: 1, trigger: 2 }, story: "Eksaserbasi PPOK dengan pasien yang masih bernapas sendiri.", learn: ["Auto-PEEP membuat sebagian usaha napas gagal memicu ventilator.", "Naikkan PEEP eksternal mendekati PEEP total. Selama masih di bawah tekanan penutupan jalan napas, hiperinflasi tidak bertambah tetapi memicu menjadi lebih mudah."], href: "/pustaka/ppok" },
  { id: "resistensi", name: "Resistensi naik mendadak", pt: { ...base, r: 32, rexp: 1.2 }, set: { mode: "VC", vt: 420, rr: 14, peep: 5, fio2: 0.4, ti: 1 }, story: "Slang trakea tertekuk atau tersumbat sekret pada paru yang normal.", learn: ["Pola khas masalah jalan napas: puncak naik, plateau tetap.", "Pindah ke mode PC: tekanan aman, tetapi volume tidal turun diam-diam."] },
  { id: "compliance", name: "Compliance turun mendadak", pt: { ...base, c: 20, shunt: 0.2 }, set: { mode: "PC", pinsp: 14, rr: 14, peep: 5, fio2: 0.4, ti: 1 }, story: "Misalnya pneumotoraks, atelektasis lobus, atau intubasi endobronkial.", learn: ["Pada PC, volume tidal langsung anjlok meski tekanan tidak berubah.", "Pada VC, puncak dan plateau sama-sama naik."] },
];

const DT = 0.005;
export class Ventilator {
  t = 0; v = 0; flow = 0; paw = 0;
  phase: Phase = "E"; kind: "wajib" | "spontan" = "wajib";
  breaths: Breath[] = []; ineffective = 0;
  private tPhase = 0; private tMand = 99; private tInsp = 99; private peak = 0; private v0 = 0; private pip = 0; private trig = false;
  private tEff = 0; private effHit = true; private vEnd = 0; private lastTi = 1; private plat = 0; private tiStart = 0;
  constructor(public set: Setting, public pt: Patient) { this.v = set.peep * pt.c; this.v0 = this.v; this.paw = set.peep; this.tMand = 60 / set.rr - 0.4; }

  /** Compliance efektif: PEEP merekrut sebagian unit pada pasien yang dapat direkrut. */
  get c() { return this.pt.c * (1 + this.pt.recruit * 0.5 * Math.min(1, Math.max(0, (this.set.peep - 5) / 10))); }
  pmus(t = this.t) {
    if (!this.pt.effort || !this.pt.rate) return 0;
    const T = 60 / this.pt.rate, x = t % T, d = Math.min(1, T * 0.42);
    return x < d ? this.pt.effort * Math.sin((Math.PI * x) / d) : 0;
  }
  private begin(kind: "wajib" | "spontan", trig: boolean) {
    this.phase = "I"; this.kind = kind; this.trig = trig; this.tPhase = 0; this.tInsp = 0; this.peak = 0; this.pip = 0; this.v0 = this.v; this.tiStart = this.t;
    if (trig) this.effHit = true;
  }
  private end() {
    const s = this.set, peepTot = this.v0 / this.c;
    this.vEnd = this.v; this.plat = this.v / this.c; this.lastTi = this.t - this.tiStart;
    this.breaths.push({ kind: this.kind, triggered: this.trig, pip: this.pip, pplat: this.plat, peepTot, autoPeep: Math.max(0, peepTot - s.peep), vti: this.v - this.v0, vte: this.v - this.v0, dp: this.plat - peepTot, ti: this.lastTi, te: 0 });
    if (this.breaths.length > 40) this.breaths.shift();
    this.phase = "E"; this.tPhase = 0;
  }
  step(dt = DT): Point {
    const s = this.set, C = this.c, R = this.pt.r / 1000, Re = (this.pt.r * this.pt.rexp) / 1000; // cmH2O/(mL/s)
    const pm = this.pmus(), cycle = 60 / s.rr;
    this.t += dt; this.tPhase += dt; this.tMand += dt; this.tInsp += dt;
    // pelacakan usaha napas yang gagal memicu
    if (this.pt.effort && this.pt.rate) {
      const T = 60 / this.pt.rate, x = this.t % T;
      if (x < this.tEff) { if (!this.effHit) this.ineffective++; this.effHit = this.phase !== "E"; }
      this.tEff = x;
    }
    if (this.phase === "E") {
      const palv = this.v / C;
      const wants = pm > 0.4 && palv - pm < s.peep - s.trigger && this.tPhase > 0.2;
      const due = this.tMand >= cycle;
      const mandatory = s.mode === "VC" || s.mode === "PC";
      if (mandatory && (wants || due)) { this.tMand = 0; this.begin("wajib", wants); }
      else if (s.mode === "SIMV" && (due || wants)) {
        const inWindow = this.tMand >= cycle * 0.7;
        if (due || inWindow) { this.tMand = 0; this.begin("wajib", wants); } else this.begin("spontan", true);
      } else if (s.mode === "PSV" && (wants || this.tInsp > 15)) this.begin(wants ? "spontan" : "wajib", wants);
      else if (s.mode === "BiPAP" && (wants || due)) { this.tMand = 0; this.begin(wants ? "spontan" : "wajib", wants); }
      else if (s.mode === "CPAP" && wants) this.begin("spontan", true);
    }
    const palv = this.v / C;
    if (this.phase === "I" || this.phase === "P") {
      const volume = s.mode === "VC" || (s.mode === "SIMV" && this.kind === "wajib");
      if (volume) {
        const tf = Math.max(0.25, s.ti - s.pause);
        this.flow = this.phase === "I" ? s.vt / tf : 0;
        this.paw = palv + R * this.flow - pm;
        if (this.phase === "I" && this.tInsp >= tf) this.phase = "P";
        if (this.tInsp >= s.ti) { this.pip = Math.max(this.pip, this.paw); this.v += this.flow * dt; this.end(); return this.point(); }
      } else {
        const support = s.mode === "PC" || s.mode === "BiPAP" ? s.pinsp : s.mode === "CPAP" ? 0 : s.ps;
        const target = s.peep + support * (1 - Math.exp(-this.tInsp / 0.06));
        this.flow = (target - palv + pm) / R;
        this.paw = target;
        this.peak = Math.max(this.peak, this.flow);
        const timed = s.mode === "PC" || (s.mode === "BiPAP" && this.kind === "wajib") || (s.mode === "PSV" && this.kind === "wajib");
        const stop = timed ? this.tInsp >= s.ti : this.tInsp > 0.2 && (this.flow < 0.25 * this.peak || this.flow <= 0 || this.tInsp > 3);
        if (stop) { this.pip = Math.max(this.pip, this.paw); this.v += this.flow * dt; this.end(); return this.point(); }
      }
      this.pip = Math.max(this.pip, this.paw);
    } else {
      // Resistor Starling: di atas tekanan kritis, aliran ekspirasi tidak dipengaruhi tekanan hilir
      this.flow = (Math.max(s.peep, this.pt.pcrit ?? 0) - palv + pm) / Re;
      if (this.flow > 0) this.flow = Math.max(0, (s.peep - palv + pm) / Re);
      if (this.flow > 0 && pm < 0.4) this.flow = 0;
      if (this.flow > 0) this.flow *= 0.15; // katup menutup: usaha pasien hampir tidak menarik aliran sebelum terpicu
      this.paw = s.peep - (this.flow > 0 ? Math.min(s.trigger, pm * 0.5) : 0) + Math.max(0, -this.flow) * 0.002;
      const b = this.breaths[this.breaths.length - 1];
      if (b) { b.te = this.tPhase; b.vte = Math.max(0, this.vEnd - this.v); }
    }
    this.v = Math.max(0, this.v + this.flow * dt);
    return this.point();
  }
  private point(): Point { return { t: this.t, p: this.paw, f: (this.flow * 60) / 1000, v: this.v - this.set.peep * this.c, phase: this.phase, kind: this.kind, trig: this.trig }; }
}

export interface Summary { pip: number; pplat: number; dp: number; autoPeep: number; vt: number; ve: number; rate: number; ie: number; paco2: number; pao2: number; sao2: number; pf: number; power: number; vtkg: number; spont: number; ineff: number }
export function summarize(vent: Ventilator, seconds: number): Summary | null {
  const bs = vent.breaths.slice(0, -1).slice(-8);
  if (!bs.length) return null;
  const s = vent.set, pt = vent.pt, m = (f: (b: Breath) => number) => bs.reduce((a, b) => a + f(b), 0) / bs.length;
  const vt = m((b) => b.vti), T = m((b) => b.ti + b.te), rate = 60 / T, ve = (vt * rate) / 1000;
  const va = Math.max(0.6, ((vt - pt.vd) * rate) / 1000);
  const paco2 = Math.min(140, (0.863 * 200) / va);
  const shunt = pt.shunt * (1 - pt.recruit * 0.55 * Math.min(1, Math.max(0, (s.peep - 5) / 10)));
  const pA = Math.max(25, alveolarPO2(s.fio2, paco2)), pao2 = pao2FromShunt(pA, shunt);
  const ph = 6.1 + Math.log10(24 / (0.0307 * paco2));
  const pip = m((b) => b.pip), dp = m((b) => b.dp);
  return { pip, pplat: m((b) => b.pplat), dp, autoPeep: m((b) => b.autoPeep), vt, ve, rate, ie: m((b) => b.te / b.ti), paco2, pao2, sao2: satO2(pao2, ph, paco2), pf: pao2 / s.fio2, power: 0.098 * rate * (vt / 1000) * (pip - dp / 2), vtkg: vt / pt.pbw, spont: bs.filter((b) => b.kind === "spontan").length / bs.length, ineff: seconds > 0 ? (vent.ineffective / seconds) * 60 : 0 };
}
/** Jalankan tanpa tampilan (untuk ringkasan cepat dan pengujian). */
export function run(set: Setting, pt: Patient, seconds = 40) {
  const v = new Ventilator(set, pt), pts: Point[] = [];
  for (let i = 0; i < seconds / DT; i++) { const p = v.step(); if (i % 2 === 0) pts.push(p); }
  return { v, pts, sum: summarize(v, seconds)! };
}
