// Kunci jawaban yang DIHITUNG dari dataset aktif (bukan angka statis).
import { Dataset, Variable, numVal, valueLabel } from '../data/types';
import {
  corrP, crosstab, describe, Describe, independentT, lillieforsKS, mannWhitney, pearsonR, riskEstimate,
  shapiroWilk, spearmanRho, TTestResult, MWResult,
} from '../lib/stats';
import { RoleKey, RoleMap } from '../content/roles';
import { id, idPshort } from './output';
import { getVar, listwise, vlab } from './procedures';

export interface NormInfo { n: number; test: 'Kolmogorov-Smirnov' | 'Shapiro-Wilk'; statistic: number; p: number; lowerBound: boolean; normal: boolean; ksP: number; swP: number; ksLB: boolean }

/** Aturan praktis (Dahlan): n > 50 baca Kolmogorov-Smirnov, n ≤ 50 baca Shapiro-Wilk. Normal bila p > 0,05. */
export function normInfo(x: number[]): NormInfo {
  const ks = lillieforsKS(x), sw = shapiroWilk(x);
  const useKS = x.length > 50;
  const p = useKS ? ks.p : sw.p;
  return {
    n: x.length, test: useKS ? 'Kolmogorov-Smirnov' : 'Shapiro-Wilk', statistic: useKS ? ks.statistic : sw.statistic,
    p, lowerBound: useKS && !!ks.lowerBound, normal: p > 0.05, ksP: ks.p, swP: sw.p, ksLB: !!ks.lowerBound,
  };
}
export const fmtNormP = (n: NormInfo) => (n.lowerBound ? '> 0,200' : idPshort(n.p));
export const fmtNormPdot = (n: NormInfo) => (n.lowerBound ? '.200*' : n.p < 0.0005 ? '.000' : n.p.toFixed(3).replace(/^0/, ''));

const YES_RE = /^(yes|ya|male|laki|small|aktif)/i;
export function yesFirst(v: Variable, codes: number[]): number[] {
  const s = [...codes].sort((a, b) => a - b);
  const i = s.findIndex((c) => YES_RE.test(valueLabel(v, c)));
  if (i > 0) { const [c] = s.splice(i, 1); s.unshift(c); }
  return s;
}

export interface CatFreq { code: number; label: string; n: number; pct: number }
function catFreq(ds: Dataset, name: string): { items: CatFreq[]; valid: number; v: Variable } {
  const { v, i } = getVar(ds, name);
  const xs = ds.rows.map((r) => numVal(v, r[i])).filter((x): x is number => x !== null);
  const codes = [...new Set(xs)].sort((a, b) => a - b);
  return { v, valid: xs.length, items: codes.map((c) => { const n = xs.filter((x) => x === c).length; return { code: c, label: valueLabel(v, c), n, pct: (100 * n) / xs.length }; }) };
}

export const fmtNP = (c: CatFreq) => `${c.n} (${id(c.pct, 1)}%)`;
export const fmtMeanSD = (d: Describe, dec = 2) => `${id(d.mean, dec)} ± ${id(d.sd, dec)}`;
export const fmtMedMinMax = (d: Describe, dec = 2) => `${id(d.median, dec)} (${id(d.min, dec)}–${id(d.max, dec)})`;
export const fmtMedIQR = (d: Describe, dec = 2) => `${id(d.median, dec)} (IQR ${id(d.q1, dec)}–${id(d.q3, dec)})`;

// ------------------------------------------------------------------ SOAL 1
export interface S1Result {
  hospsize: CatFreq[]; gender: CatFreq[]; diabetes: CatFreq[]; obesity: CatFreq[];
  ageDesc: Describe; ageNorm: NormInfo; agePresent: string; N: number; labels: Record<string, string>;
}
export function soal1(ds: Dataset, m: RoleMap): S1Result {
  const f = (r: RoleKey) => catFreq(ds, need(m, r));
  const hs = f('hospsize'), g = f('gender'), dm = f('diabetes'), ob = f('obesity');
  const age = listwise(ds, [need(m, 'age')]).map((r) => r[0]);
  const d = describe(age), nn = normInfo(age);
  const order = (c: ReturnType<typeof catFreq>) => yesFirst(c.v, c.items.map((x) => x.code)).map((code) => c.items.find((x) => x.code === code)!);
  return {
    hospsize: hs.items, gender: order(g), diabetes: order(dm), obesity: order(ob), ageDesc: d, ageNorm: nn,
    agePresent: nn.normal ? fmtMeanSD(d) : fmtMedMinMax(d), N: ds.rows.length,
    labels: { hospsize: vlab(hs.v), gender: vlab(g.v), diabetes: vlab(dm.v), obesity: vlab(ob.v), age: vlab(getVar(ds, need(m, 'age')).v) },
  };
}

// ------------------------------------------------------------------ SOAL 2
export interface BivResult {
  role: RoleKey; factorName: string; factorLabel: string; outcomeLabel: string;
  rowLabels: [string, string]; colLabels: [string, string]; // urutan tabel PPT (Yes/Male dahulu)
  cells: [[number, number], [number, number]]; // [baris][Yes, No]
  N: number; minExpected: number; cellsLt5: number; nCells: number;
  pPearson: number; chi: number; pYates: number; yates: number; pFisher: number;
  useFisher: boolean; test: string; p: number;
  or?: { or: number; lo: number; hi: number };
  spss: { rowOrder: [string, string]; colOrder: [string, string]; or?: { or: number; lo: number; hi: number } };
  ok: boolean; message?: string;
}

export function bivariate(ds: Dataset, m: RoleMap, role: RoleKey): BivResult {
  const fn = need(m, role), on = need(m, 'obesity');
  const fv = getVar(ds, fn).v, ov = getVar(ds, on).v;
  const data = listwise(ds, [fn, on]);
  const x = crosstab(data.map((r) => r[0]), data.map((r) => r[1]));
  const base = { role, factorName: fn, factorLabel: vlab(fv), outcomeLabel: vlab(ov) };
  if (x.rowVals.length !== 2 || x.colVals.length !== 2) {
    return { ...base, ok: false, message: `Tabel bukan 2×2 (${x.rowVals.length}×${x.colVals.length}). OR hanya dihitung untuk tabel 2×2.`, rowLabels: ['', ''], colLabels: ['', ''], cells: [[0, 0], [0, 0]], N: x.N, minExpected: x.minExpected, cellsLt5: x.cellsLt5, nCells: x.nCells, pPearson: x.pearson.p, chi: x.pearson.value, pYates: NaN, yates: NaN, pFisher: NaN, useFisher: false, test: 'Pearson Chi-Square', p: x.pearson.p, spss: { rowOrder: ['', ''], colOrder: ['', ''] } };
  }
  const ro = yesFirst(fv, x.rowVals), co = yesFirst(ov, x.colVals);
  const cnt = (rv: number, cv: number) => x.counts[x.rowVals.indexOf(rv)][x.colVals.indexOf(cv)];
  const cells: [[number, number], [number, number]] = [[cnt(ro[0], co[0]), cnt(ro[0], co[1])], [cnt(ro[1], co[0]), cnt(ro[1], co[1])]];
  const useFisher = x.cellsLt5 > 0;
  const r = riskEstimate(cells[0][0], cells[0][1], cells[1][0], cells[1][1]);
  const rs = x.risk;
  return {
    ...base, ok: true,
    rowLabels: [valueLabel(fv, ro[0]), valueLabel(fv, ro[1])], colLabels: [valueLabel(ov, co[0]), valueLabel(ov, co[1])],
    cells, N: x.N, minExpected: x.minExpected, cellsLt5: x.cellsLt5, nCells: x.nCells,
    pPearson: x.pearson.p, chi: x.pearson.value, pYates: x.yates!.p, yates: x.yates!.value, pFisher: x.fisher!.p2,
    useFisher, test: useFisher ? "Fisher's Exact Test" : 'Chi-Square (Pearson)', p: useFisher ? x.fisher!.p2 : x.pearson.p,
    or: r ? { or: r.or, lo: r.orLo, hi: r.orHi } : undefined,
    spss: {
      rowOrder: [valueLabel(fv, x.rowVals[0]), valueLabel(fv, x.rowVals[1])], colOrder: [valueLabel(ov, x.colVals[0]), valueLabel(ov, x.colVals[1])],
      or: rs ? { or: rs.or, lo: rs.orLo, hi: rs.orHi } : undefined,
    },
  };
}

// ------------------------------------------------------------------ SOAL 3
export interface GroupInfo { code: number; label: string; d: Describe; norm: NormInfo }
export interface TwoGroupResult {
  testRole: RoleKey; groupRole: RoleKey; testLabel: string; groupLabel: string;
  groups: [GroupInfo, GroupInfo]; allNormal: boolean; chosen: 't' | 'mw';
  tt: TTestResult; mw: MWResult; leveneEqual: boolean;
  p: number; present: [string, string]; dec: number;
}
export function twoGroup(ds: Dataset, m: RoleMap, testRole: RoleKey, groupRole: RoleKey): TwoGroupResult {
  const tn = need(m, testRole), gn = need(m, groupRole);
  const tv = getVar(ds, tn).v, gv = getVar(ds, gn).v;
  const data = listwise(ds, [tn, gn]);
  const codes = yesFirst(gv, [...new Set(data.map((r) => r[1]))]);
  if (codes.length < 2) throw new Error(`${vlab(gv)} harus punya 2 kelompok.`);
  const [c1, c2] = codes;
  const a = data.filter((r) => r[1] === c1).map((r) => r[0]);
  const b = data.filter((r) => r[1] === c2).map((r) => r[0]);
  const g = (code: number, x: number[]): GroupInfo => ({ code, label: valueLabel(gv, code), d: describe(x), norm: normInfo(x) });
  const groups: [GroupInfo, GroupInfo] = [g(c1, a), g(c2, b)];
  const allNormal = groups.every((x) => x.norm.normal);
  const tt = independentT(a, b), mw = mannWhitney(a, b);
  const leveneEqual = tt.levene.p > 0.05;
  const chosen = allNormal ? 't' : 'mw';
  const dec = tv.decimals > 0 ? tv.decimals : groups[0].d.mean > 1000 ? 0 : 2;
  const present = groups.map((x) => (chosen === 't' ? fmtMeanSD(x.d, dec) : fmtMedMinMax(x.d, dec))) as [string, string];
  return {
    testRole, groupRole, testLabel: vlab(tv), groupLabel: vlab(gv), groups, allNormal, chosen, tt, mw, leveneEqual,
    p: chosen === 't' ? (leveneEqual ? tt.equal.p : tt.unequal.p) : mw.p, present, dec,
  };
}

// ------------------------------------------------------------------ SOAL 4
export interface CorrResult {
  xRole: RoleKey; yRole: RoleKey; xLabel: string; yLabel: string;
  xd: Describe; yd: Describe; xn: NormInfo; yn: NormInfo; bothNormal: boolean;
  method: 'Pearson' | 'Spearman'; r: number; p: number; n: number;
  pearson: { r: number; p: number }; spearman: { r: number; p: number };
  strength: string; direction: string; present: [string, string];
}
export function strengthOf(r: number): string {
  const a = Math.abs(r);
  return a < 0.2 ? 'sangat lemah' : a < 0.4 ? 'lemah' : a < 0.6 ? 'sedang' : a < 0.8 ? 'kuat' : 'sangat kuat';
}
export function correlation(ds: Dataset, m: RoleMap, xRole: RoleKey, yRole: RoleKey): CorrResult {
  const xn = need(m, xRole), yn = need(m, yRole);
  const data = listwise(ds, [xn, yn]);
  const x = data.map((r) => r[0]), y = data.map((r) => r[1]);
  const xd = describe(x), yd = describe(y), xN = normInfo(x), yN = normInfo(y);
  const pr = pearsonR(x, y), sr = spearmanRho(x, y);
  const pearson = { r: pr, p: corrP(pr, x.length) }, spearman = { r: sr, p: corrP(sr, x.length) };
  const both = xN.normal && yN.normal;
  const use = both ? pearson : spearman;
  const pres = (d: Describe, n: NormInfo) => (n.normal ? fmtMeanSD(d) : fmtMedMinMax(d));
  return {
    xRole, yRole, xLabel: vlab(getVar(ds, xn).v), yLabel: vlab(getVar(ds, yn).v), xd, yd, xn: xN, yn: yN, bothNormal: both,
    method: both ? 'Pearson' : 'Spearman', r: use.r, p: use.p, n: x.length, pearson, spearman,
    strength: strengthOf(use.r), direction: use.r > 0 ? 'positif (searah)' : use.r < 0 ? 'negatif (berlawanan arah)' : 'tidak ada arah',
    present: [pres(xd, xN), pres(yd, yN)],
  };
}

export function need(m: RoleMap, r: RoleKey): string {
  const v = m[r];
  if (!v) throw new Error(`Variabel untuk "${r}" belum dipetakan. Atur di Dataset Library → Pemetaan Variabel.`);
  return v;
}

// ------------------------------------------------------------------ Kunci 1–60
export interface Blank { no: number; soal: 1 | 2 | 3 | 4; label: string; answer: string; num?: number; tol?: number; note?: string; group?: string; cat?: string }

export function allBlanks(stroke: Dataset | null, sm: RoleMap, diab: Dataset | null, dm: RoleMap): { blanks: Blank[]; errors: string[] } {
  const blanks: Blank[] = [];
  const errors: string[] = [];
  const tryDo = (f: () => void) => { try { f(); } catch (e) { errors.push((e as Error).message); } };
  if (stroke) {
    tryDo(() => {
      const s = soal1(stroke, sm);
      const put = (no: number, label: string, c?: CatFreq) => blanks.push({ no, soal: 1, label, answer: c ? fmtNP(c) : '—', num: c?.n, tol: 0 });
      ['Small', 'Medium', 'Large'].forEach((l, i) => put(1 + i, `Hospital size — ${s.hospsize[i]?.label ?? l}, n (%)`, s.hospsize[i]));
      put(4, `Gender — ${s.gender[0]?.label}, n (%)`, s.gender[0]); put(5, `Gender — ${s.gender[1]?.label}, n (%)`, s.gender[1]);
      put(6, `Diabetes — ${s.diabetes[0]?.label}, n (%)`, s.diabetes[0]); put(7, `Diabetes — ${s.diabetes[1]?.label}, n (%)`, s.diabetes[1]);
      put(8, `Obesity — ${s.obesity[0]?.label}, n (%)`, s.obesity[0]); put(9, `Obesity — ${s.obesity[1]?.label}, n (%)`, s.obesity[1]);
      blanks.push({
        no: 10, soal: 1, label: `Age — ${s.ageNorm.normal ? 'mean ± SD' : 'median (min–max)'}`, answer: s.agePresent,
        num: s.ageNorm.normal ? s.ageDesc.mean : s.ageDesc.median, tol: 0.05,
        note: `Normalitas ${s.ageNorm.test} p ${fmtNormP(s.ageNorm)} → ${s.ageNorm.normal ? 'normal' : 'tidak normal'}`,
      });
    });
    const biv: [RoleKey, number][] = [['gender', 11], ['active', 18], ['smoker', 25], ['diabetes', 32]];
    biv.forEach(([role, start]) => tryDo(() => {
      const b = bivariate(stroke, sm, role);
      const [r1, r2] = b.rowLabels;
      blanks.push({ no: start, soal: 2, label: `${b.factorLabel} ${r1} — Obesity ${b.colLabels[0]} (n)`, answer: String(b.cells[0][0]), num: b.cells[0][0], tol: 0, group: b.factorLabel, cat: r1 });
      blanks.push({ no: start + 1, soal: 2, label: `${b.factorLabel} ${r1} — Obesity ${b.colLabels[1]} (n)`, answer: String(b.cells[0][1]), num: b.cells[0][1], tol: 0 });
      blanks.push({ no: start + 2, soal: 2, label: `${b.factorLabel} ${r2} — Obesity ${b.colLabels[0]} (n)`, answer: String(b.cells[1][0]), num: b.cells[1][0], tol: 0, group: b.factorLabel, cat: r2 });
      blanks.push({ no: start + 3, soal: 2, label: `${b.factorLabel} ${r2} — Obesity ${b.colLabels[1]} (n)`, answer: String(b.cells[1][1]), num: b.cells[1][1], tol: 0 });
      blanks.push({ no: start + 4, soal: 2, label: `${b.factorLabel} — nilai p`, answer: idPshort(b.p), num: b.p, tol: 0.0015, note: b.test });
      blanks.push({ no: start + 5, soal: 2, label: `${b.factorLabel} — uji`, answer: b.test, note: b.useFisher ? `Ada ${b.cellsLt5} sel expected < 5` : `Semua expected ≥ 5 (min ${id(b.minExpected, 2)})` });
      blanks.push({
        no: start + 6, soal: 2, label: `${b.factorLabel} — OR (IK 95%)`,
        answer: b.or ? `${id(b.or.or, 3)} (${id(b.or.lo, 3)}–${id(b.or.hi, 3)})` : 'tidak dapat dihitung (ada sel 0)', num: b.or?.or, tol: 0.0015,
      });
    }));
    blanks.push({ no: 39, soal: 2, label: 'Esai: nilai OR dan CI physical activity–obesity', answer: '→ Essay Answer Generator' });
    blanks.push({ no: 40, soal: 2, label: 'Esai: makna OR & CI', answer: '→ Essay Answer Generator' });
    const tg: [RoleKey, RoleKey, number, number][] = [['cost', 'diabetes', 41, 43], ['age', 'smoker', 46, 48]];
    tg.forEach(([t, g, s, e]) => tryDo(() => {
      const r = twoGroup(stroke, sm, t, g);
      r.groups.forEach((gr, k) => blanks.push({
        no: s + k, soal: 3, label: `${r.testLabel} — ${r.groupLabel} ${gr.label} (${r.chosen === 't' ? 'mean ± SD' : 'median (min–max)'})`,
        answer: r.present[k], num: r.chosen === 't' ? gr.d.mean : gr.d.median, tol: 0.05,
        note: `${gr.norm.test} p ${fmtNormP(gr.norm)}`,
      }));
      blanks.push({ no: e, soal: 3, label: 'Esai: uji yang digunakan', answer: r.chosen === 't' ? 'Independent-Samples T-Test' : 'Mann-Whitney U' });
      blanks.push({ no: e + 1, soal: 3, label: 'Esai: alasan pemilihan uji', answer: '→ Essay Answer Generator' });
      blanks.push({ no: e + 2, soal: 3, label: 'Esai: nilai p & maknanya', answer: idPshort(r.p), num: r.p, tol: 0.0015 });
    }));
  } else errors.push('Dataset stroke_valid belum dimuat.');
  if (diab) {
    const cr: [RoleKey, RoleKey, number][] = [['glucose', 'cost', 51], ['age', 'cost', 56]];
    cr.forEach(([x, y, s]) => tryDo(() => {
      const c = correlation(diab, dm, x, y);
      blanks.push({ no: s, soal: 4, label: `${c.xLabel} (${c.xn.normal ? 'mean ± SD' : 'median (min–max)'})`, answer: c.present[0], num: c.xn.normal ? c.xd.mean : c.xd.median, tol: 0.05, note: `${c.xn.test} p ${fmtNormP(c.xn)}` });
      blanks.push({ no: s + 1, soal: 4, label: `${c.yLabel} (${c.yn.normal ? 'mean ± SD' : 'median (min–max)'})`, answer: c.present[1], num: c.yn.normal ? c.yd.mean : c.yd.median, tol: 0.05, note: `${c.yn.test} p ${fmtNormP(c.yn)}` });
      blanks.push({ no: s + 2, soal: 4, label: `Esai: nilai korelasi (${c.method === 'Pearson' ? 'r' : 'rho'})`, answer: id(c.r, 3), num: c.r, tol: 0.0015 });
      blanks.push({ no: s + 3, soal: 4, label: 'Esai: nilai p & makna r dan p', answer: idPshort(c.p), num: c.p, tol: 0.0015 });
      blanks.push({ no: s + 4, soal: 4, label: 'Esai: uji yang digunakan & alasannya', answer: `Korelasi ${c.method}` });
    }));
  } else errors.push('Dataset diabetes_cost belum dimuat.');
  blanks.sort((a, b) => a.no - b.no);
  return { blanks, errors };
}
