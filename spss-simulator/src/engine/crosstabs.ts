import { pchisqUpper, dhyper, qnorm, pnorm } from './distributions';
import { sum } from './descriptives';

export interface CrosstabResult {
  table: number[][];
  rowTotals: number[];
  colTotals: number[];
  N: number;
  expected: number[][];
  pearson: { value: number; df: number; p: number };
  continuity: { value: number; df: number; p: number } | null;
  likelihood: { value: number; df: number; p: number };
  linear: { value: number; df: number; p: number } | null;
  fisher: { p2: number; p1: number } | null;
  cellsBelow5: number;
  minExpected: number;
  phi: number;
  cramerV: number;
  contingencyC: number;
  risk: RiskEstimate | null;
}
export interface RiskEstimate {
  or: number; orLow: number; orHigh: number;
  rr1: number; rr1Low: number; rr1High: number; // risiko kolom 1: baris1 / baris2
  rr2: number; rr2Low: number; rr2High: number; // risiko kolom 2
}

/** Fisher exact 2x2: p dua sisi (jumlah peluang ≤ peluang teramati) dan satu sisi (arah teramati). */
export function fisherExact(t: number[][]): { p2: number; p1: number } {
  const [[a, b], [c, d]] = t;
  const r1 = a + b, r2 = c + d, c1 = a + c, N = a + b + c + d;
  const lo = Math.max(0, c1 - r2), hi = Math.min(r1, c1);
  const pObs = dhyper(a, c1, N, r1);
  let p2 = 0, pLe = 0, pGe = 0;
  for (let x = lo; x <= hi; x++) {
    const px = dhyper(x, c1, N, r1);
    if (px <= pObs * (1 + 1e-7)) p2 += px;
    if (x <= a) pLe += px;
    if (x >= a) pGe += px;
  }
  return { p2: Math.min(1, p2), p1: Math.min(1, Math.min(pLe, pGe)) };
}

export function crosstab(table: number[][], ci = 0.95, rowScores?: number[], colScores?: number[]): CrosstabResult {
  const R = table.length, C = table[0].length;
  const rowTotals = table.map((r) => sum(r));
  const colTotals = table[0].map((_, j) => sum(table.map((r) => r[j])));
  const N = sum(rowTotals);
  const expected = table.map((r, i) => r.map((_, j) => (rowTotals[i] * colTotals[j]) / N));
  let chi = 0, g2 = 0, below5 = 0, minE = Infinity;
  for (let i = 0; i < R; i++)
    for (let j = 0; j < C; j++) {
      const o = table[i][j], e = expected[i][j];
      if (e > 0) chi += (o - e) ** 2 / e;
      if (o > 0) g2 += 2 * o * Math.log(o / e);
      if (e < 5) below5++;
      minE = Math.min(minE, e);
    }
  const df = (R - 1) * (C - 1);
  let continuity = null, fisher = null, risk: RiskEstimate | null = null;
  if (R === 2 && C === 2) {
    const [[a, b], [c, d]] = table;
    const diff = Math.abs(a * d - b * c);
    const corr = Math.max(0, diff - N / 2);
    const yates = (N * corr * corr) / (rowTotals[0] * rowTotals[1] * colTotals[0] * colTotals[1]);
    continuity = { value: yates, df: 1, p: pchisqUpper(yates, 1) };
    fisher = fisherExact(table);
    const z = qnorm(1 - (1 - ci) / 2);
    if (a > 0 && b > 0 && c > 0 && d > 0) {
      const or = (a * d) / (b * c);
      const seor = Math.sqrt(1 / a + 1 / b + 1 / c + 1 / d);
      const p1 = a / (a + b), p2 = c / (c + d);
      const rr1 = p1 / p2;
      const se1 = Math.sqrt(1 / a - 1 / (a + b) + 1 / c - 1 / (c + d));
      const q1 = b / (a + b), q2 = d / (c + d);
      const rr2 = q1 / q2;
      const se2 = Math.sqrt(1 / b - 1 / (a + b) + 1 / d - 1 / (c + d));
      risk = {
        or, orLow: Math.exp(Math.log(or) - z * seor), orHigh: Math.exp(Math.log(or) + z * seor),
        rr1, rr1Low: Math.exp(Math.log(rr1) - z * se1), rr1High: Math.exp(Math.log(rr1) + z * se1),
        rr2, rr2Low: Math.exp(Math.log(rr2) - z * se2), rr2High: Math.exp(Math.log(rr2) + z * se2),
      };
    }
  }
  // Linear-by-linear association = (N-1) r^2 menggunakan skor kategori
  let linear = null;
  if (R > 1 && C > 1) {
    const rs = rowScores ?? table.map((_, i) => i + 1);
    const cs = colScores ?? table[0].map((_, j) => j + 1);
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    for (let i = 0; i < R; i++)
      for (let j = 0; j < C; j++) {
        const w = table[i][j];
        sx += w * rs[i]; sy += w * cs[j]; sxx += w * rs[i] ** 2; syy += w * cs[j] ** 2; sxy += w * rs[i] * cs[j];
      }
    const cov = sxy - (sx * sy) / N;
    const r = cov / Math.sqrt((sxx - (sx * sx) / N) * (syy - (sy * sy) / N));
    const v = (N - 1) * r * r;
    linear = { value: v, df: 1, p: pchisqUpper(v, 1) };
  }
  let phi = Math.sqrt(chi / N);
  if (R === 2 && C === 2) {
    const [[a, b], [c, d]] = table;
    phi = (a * d - b * c) / Math.sqrt(rowTotals[0] * rowTotals[1] * colTotals[0] * colTotals[1]);
  }
  const cramerV = Math.sqrt(chi / (N * (Math.min(R, C) - 1)));
  return {
    table, rowTotals, colTotals, N, expected,
    pearson: { value: chi, df, p: pchisqUpper(chi, df) },
    continuity,
    likelihood: { value: g2, df, p: pchisqUpper(g2, df) },
    linear, fisher,
    cellsBelow5: below5,
    minExpected: minE,
    phi, cramerV,
    contingencyC: Math.sqrt(chi / (chi + N)),
    risk,
  };
}

/** McNemar untuk tabel 2x2 berpasangan (binomial eksak seperti SPSS). */
export function mcnemar(b: number, c: number): number {
  const n = b + c;
  const k = Math.min(b, c);
  let p = 0;
  for (let i = 0; i <= k; i++) p += Math.exp(lnC(n, i) - n * Math.LN2);
  void pnorm;
  return Math.min(1, 2 * p);
}
function lnC(n: number, k: number) {
  let s = 0;
  for (let i = 1; i <= k; i++) s += Math.log(n - k + i) - Math.log(i);
  return s;
}
