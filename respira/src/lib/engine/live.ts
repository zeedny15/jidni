import { forced, sampleAt, tidalCycle, volumes, type Cycle, type Lung } from "./respiratory";

export interface LiveState { t: number; v: number; flow: number; ppl: number; palv: number; phase: "Inspirasi" | "Ekspirasi" | "Manuver"; }
/** Penggerak waktu nyata: menyambung siklus napas tenang dengan manuver kapasitas vital. Volume dalam mL di atas FRC pasif. */
export class LiveLung {
  lung: Lung; cyc: Cycle; t = 0; ph = 0; man: { t: number; from: number; seq: { v: number; f: number; t: number }[] } | null = null; want = false; hist: { t: number; y: number }[] = []; s: LiveState;
  constructor(l: Lung) { this.lung = l; this.cyc = tidalCycle(l); this.s = { t: 0, v: 0, flow: 0, ppl: -5, palv: 0, phase: "Inspirasi" }; }
  set(l: Lung) { const k = this.ph / this.cyc.T; this.lung = l; this.cyc = tidalCycle(l); this.ph = k * this.cyc.T; }
  maneuver() { this.want = true; }
  get busy() { return this.want || !!this.man; }
  step(dt: number) {
    this.t += dt; const L = this.lung;
    if (this.man) {
      const m = this.man, S = m.seq; m.t += dt;
      let i = S.findIndex((q) => q.t >= m.t); if (i < 0) i = S.length - 1;
      const a = S[Math.max(0, i - 1)], b = S[i], k = b.t > a.t ? Math.min(1, (m.t - a.t) / (b.t - a.t)) : 1, v = a.v + (b.v - a.v) * k, f = a.f + (b.f - a.f) * k;
      this.s = { t: this.t, v, flow: f, palv: -f * L.raw, ppl: -5 - v / L.cl - f * L.raw * (f < 0 ? 0.6 : 1), phase: "Manuver" };
      if (m.t >= S[S.length - 1].t) { this.man = null; this.ph = 0; }
    } else {
      const p0 = this.ph; this.ph += dt;
      if (this.ph >= this.cyc.T) { this.ph %= this.cyc.T; if (this.want) { this.want = false; this.start(); } }
      void p0; const q = sampleAt(this.cyc, this.ph);
      this.s = { t: this.t, v: q.v, flow: q.flow, ppl: q.ppl, palv: q.palv, phase: this.ph < this.cyc.ti ? "Inspirasi" : "Ekspirasi" };
    }
    this.hist.push({ t: this.t, y: (volumes(L).frc + this.s.v) / 1000 }); if (this.hist.length > 2600) this.hist.splice(0, 600);
    return this.s;
  }
  private start() {
    const L = this.lung, top = L.irv + L.vt, bottom = -L.erv, F = forced(L), seq: { v: number; f: number; t: number }[] = [], v0 = this.s.v, ti = 1.7;
    for (let i = 0; i <= 30; i++) { const u = i / 30; seq.push({ t: u * ti, v: v0 + (top - v0) * (0.5 - 0.5 * Math.cos(Math.PI * u)), f: (((top - v0) / 1000) * Math.PI * Math.sin(Math.PI * u)) / (2 * ti) }); }
    const t1 = ti + 0.35; seq.push({ t: t1, v: top, f: 0 });
    F.vt.filter((_, i) => i % 3 === 0).forEach((q, i, a) => { if (q.t > 7) return; const n = a[i + 1]; seq.push({ t: t1 + 0.01 + q.t, v: top - (q.v / F.fvc) * (top - bottom), f: n ? -(n.v - q.v) / Math.max(0.01, n.t - q.t) : 0 }); });
    const t2 = seq[seq.length - 1].t, v2 = seq[seq.length - 1].v;
    for (let i = 1; i <= 16; i++) { const u = i / 16; seq.push({ t: t2 + u * 1.2, v: v2 * (0.5 + 0.5 * Math.cos(Math.PI * u)), f: ((-v2 / 1000) * Math.PI * Math.sin(Math.PI * u)) / 2.4 }); }
    this.man = { t: 0, from: this.t, seq };
  }
}
