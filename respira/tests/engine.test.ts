import { describe, expect, it } from "vitest";
import * as R from "@/lib/engine/respiratory";
import * as G from "@/lib/engine/gas";
import { CASES, DEFAULT_SET, run, type Setting } from "@/lib/engine/ventilator";

describe("rumus dasar ventilasi", () => {
  it("VE, VA, C, R sesuai definisi", () => {
    expect(R.minuteVent(12, 500)).toBeCloseTo(6);
    expect(R.alveolarVent(12, 500, 150)).toBeCloseTo(4.2);
    expect(R.compliance(500, 2.5)).toBe(200);
    expect(R.resistance(3, 2)).toBe(1.5);
  });
  it("volume dan kapasitas konsisten", () => {
    const v = R.volumes(R.NORMAL);
    expect(v.tlc).toBe(v.vc + R.NORMAL.rv);
    expect(v.tlc).toBeGreaterThan(5500); expect(v.tlc).toBeLessThan(6300);
  });
  it("siklus tidal menghasilkan volume tidal yang diminta dan kembali ke dasar", () => {
    for (const p of R.PRESETS) {
      const c = R.tidalCycle(p.lung), vs = c.samples.map((s) => s.v);
      expect(Math.max(...vs) - Math.min(...vs)).toBeCloseTo(p.lung.vt, 0);
      expect(c.samples.at(-1)!.v).toBeCloseTo(c.samples[0].v, 3);
    }
  });
  it("kerja napas normal kecil, fibrosis dan asma lebih besar", () => {
    const w = (id: string) => R.tidalCycle(R.presetOf(id).lung).wobMin;
    expect(w("normal")).toBeGreaterThan(1); expect(w("normal")).toBeLessThan(6);
    expect(w("fibrosis")).toBeGreaterThan(w("normal")); expect(w("asma")).toBeGreaterThan(w("normal"));
  });
});
describe("spirometri paksa", () => {
  const f = Object.fromEntries(R.PRESETS.map((p) => [p.id, R.forced(p.lung)]));
  it("normal", () => { expect(f.normal.ratio).toBeGreaterThan(0.76); expect(f.normal.ratio).toBeLessThan(0.87); expect(f.normal.pef).toBeGreaterThan(7.5); expect(f.normal.pef).toBeLessThan(11); });
  it("semua pola obstruktif berada di bawah 0,70", () => { for (const k of ["obstruktif", "asma", "ppok", "emfisema"]) expect(f[k].ratio, k).toBeLessThan(0.7); for (const k of ["obstruktif", "asma", "ppok", "emfisema"]) expect(f[k].ratio, k).toBeGreaterThan(0.25); });
  it("restriktif: rasio normal/tinggi, FVC kecil", () => { for (const k of ["restriktif", "fibrosis"]) { expect(f[k].ratio, k).toBeGreaterThan(0.8); expect(f[k].fvc).toBeLessThan(f.normal.fvc * 0.7); } });
  it("tercetak untuk pemeriksaan", () => { console.table(Object.fromEntries(Object.entries(f).map(([k, x]) => [k, { fvc: +x.fvc.toFixed(2), fev1: +x.fev1.toFixed(2), ratio: +x.ratio.toFixed(2), pef: +x.pef.toFixed(1), pao2: +R.gases(R.presetOf(k).lung).pao2.toFixed(0), paco2: +R.gases(R.presetOf(k).lung).paco2.toFixed(0), wob: +R.tidalCycle(R.presetOf(k).lung).wobMin.toFixed(1), trap: +R.tidalCycle(R.presetOf(k).lung).trapped.toFixed(0) }]))); });
});
describe("gas darah", () => {
  it("kurva Severinghaus pada titik acuan", () => {
    expect(G.satO2(26.8)).toBeCloseTo(0.5, 1); expect(G.satO2(40)).toBeCloseTo(0.75, 1); expect(G.satO2(60)).toBeGreaterThan(0.88); expect(G.satO2(60)).toBeLessThan(0.92); expect(G.satO2(100)).toBeCloseTo(0.975, 2);
    expect(G.p50()).toBeGreaterThan(26); expect(G.p50()).toBeLessThan(27.6);
  });
  it("efek Bohr, suhu, dan DPG menggeser ke kanan", () => { expect(G.p50(7.2)).toBeGreaterThan(G.p50()); expect(G.p50(7.4, 60)).toBeGreaterThan(G.p50()); expect(G.p50(7.4, 40, 39)).toBeGreaterThan(G.p50()); expect(G.p50(7.4, 40, 37, 7)).toBeGreaterThan(G.p50()); });
  it("persamaan gas alveolus pada udara ruangan", () => expect(G.alveolarPO2(0.21, 40)).toBeCloseTo(101.7, 0));
  it("kandungan O2 arteri sekitar 20 mL/dL", () => expect(G.o2Content(95, 0.97)).toBeCloseTo(19.8, 0));
  it("kandungan CO2 arteri-vena fisiologis dan ada efek Haldane", () => {
    const a = G.co2Content(40, 0.97), v = G.co2Content(46, 0.75);
    expect(a).toBeGreaterThan(44); expect(a).toBeLessThan(52); expect(v - a).toBeGreaterThan(2.5); expect(v - a).toBeLessThan(6.5);
    expect(G.co2Content(40, 0.7)).toBeGreaterThan(G.co2Content(40, 0.97));
  });
  it("diagram V/Q: 0 -> darah vena, ~1 -> normal, tak hingga -> udara inspirasi", () => {
    expect(G.vqUnit(0).po2).toBeCloseTo(40, 0); const n = G.vqUnit(0.85); expect(n.po2).toBeGreaterThan(90); expect(n.po2).toBeLessThan(115); expect(n.pco2).toBeGreaterThan(34); expect(n.pco2).toBeLessThan(43);
    expect(G.vqUnit(1000).po2).toBeCloseTo(149.7, 0); expect(G.vqUnit(0.1).po2).toBeLessThan(60); expect(G.vqUnit(10).pco2).toBeLessThan(18);
  });
  it("pintas: oksigen 100% tidak memulihkan PaO2 pada pintas besar", () => { expect(G.pao2FromShunt(G.alveolarPO2(1, 40), 0.4)).toBeLessThan(90); expect(G.pao2FromShunt(G.alveolarPO2(0.21, 40), 0.02)).toBeGreaterThan(85); });
  it("darah kapiler setimbang pada sepertiga pertama lintasan normal, tidak pada membran tebal saat latihan", () => {
    const n = G.capillaryTransit(100, 25); expect(n[25].po2).toBeGreaterThan(88);
    expect(G.capillaryTransit(100, 6, 0.25).at(-1)!.po2).toBeLessThan(75);
  });
});
describe("ventilator", () => {
  const go = (id: string, o: Partial<Setting> = {}) => { const c = CASES.find((x) => x.id === id)!; return run({ ...DEFAULT_SET, ...c.set, ...o }, c.pt).sum; };
  it("VC memberi volume tidal yang ditetapkan; PIP - Pplat = R x aliran", () => { const s = go("normal"); expect(s.vt).toBeCloseTo(420, -1); expect(s.pip - s.pplat).toBeCloseTo((10 * 0.42) / 0.8, 0); expect(s.rate).toBeCloseTo(14, 0); expect(s.pplat).toBeCloseTo(5 + 420 / 55, 0); });
  it("resistensi menaikkan puncak saja, compliance menaikkan keduanya", () => { const n = go("normal"), r = go("resistensi"), c = go("restriktif"); expect(r.pip).toBeGreaterThan(n.pip + 8); expect(r.pplat - n.pplat).toBeLessThan(2.5); expect(c.pplat).toBeGreaterThan(n.pplat + 8); });
  it("PC: volume tidal turun bila compliance turun", () => { const a = go("compliance"), b = go("normal", { mode: "PC", pinsp: 14 }); expect(a.vt).toBeLessThan(b.vt * 0.6); });
  it("auto-PEEP muncul pada obstruksi dan berkurang bila frekuensi turun", () => { const a = go("obstruktif"), b = go("obstruktif", { rr: 10 }); expect(a.autoPeep).toBeGreaterThan(4); expect(b.autoPeep).toBeLessThan(a.autoPeep / 2); });
  it("ARDS: PEEP memperbaiki oksigenasi, VT kecil menurunkan driving pressure", () => { const a = go("ards"), b = go("ards", { peep: 14, vt: 390 }); expect(b.pao2).toBeGreaterThan(a.pao2); expect(b.dp).toBeLessThan(a.dp); });
  it("PSV dipicu pasien; PEEP eksternal mengurangi usaha gagal pada PPOK", () => { const a = go("ppok"), b = go("ppok", { peep: 8 }); expect(b.spont).toBe(1); expect(a.autoPeep).toBeGreaterThan(1); expect(a.ineff).toBeGreaterThan(5); expect(b.ineff).toBeLessThan(1); });
  it("SIMV mencampur napas wajib dan spontan", () => { const c = CASES[0]; const s = run({ ...DEFAULT_SET, mode: "SIMV", rr: 8 }, { ...c.pt, effort: 8, rate: 18 }).sum; expect(s.spont).toBeGreaterThan(0.2); expect(s.spont).toBeLessThan(0.95); });
  it("CPAP: ventilasi hanya dari usaha pasien", () => { const c = CASES[0]; const s = run({ ...DEFAULT_SET, mode: "CPAP" }, { ...c.pt, effort: 10, rate: 16 }).sum; expect(s.vt).toBeGreaterThan(150); const none = run({ ...DEFAULT_SET, mode: "CPAP" }, c.pt).v.breaths.length; expect(none).toBe(0); });
  it("BiPAP cadangan berjalan tanpa usaha", () => { const s = go("normal", { mode: "BiPAP", pinsp: 10 }); expect(s.rate).toBeCloseTo(14, 0); });
  it("ringkasan tercetak", () => console.table(Object.fromEntries(CASES.map((c) => { const s = go(c.id); return [c.id, { pip: +s.pip.toFixed(1), plat: +s.pplat.toFixed(1), dp: +s.dp.toFixed(1), auto: +s.autoPeep.toFixed(1), vt: +s.vt.toFixed(0), rate: +s.rate.toFixed(1), ie: +s.ie.toFixed(1), pco2: +s.paco2.toFixed(0), po2: +s.pao2.toFixed(0), mp: +s.power.toFixed(1), ineff: +s.ineff.toFixed(1) }]; }))));
});
