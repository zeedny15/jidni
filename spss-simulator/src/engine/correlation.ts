import { pt2, pnorm } from './distributions';
import { mean, rank, sum } from './descriptives';
import { inverse } from './matrix';

export interface CorrResult { r: number; p: number; n: number }

export function pearson(x: number[], y: number[]): CorrResult {
  const n = x.length;
  const mx = mean(x), my = mean(y);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  const r = sxy / Math.sqrt(sxx * syy);
  return { r, p: corrP(r, n - 2), n };
}

export function corrP(r: number, df: number): number {
  if (Math.abs(r) >= 1) return 0;
  const t = (r * Math.sqrt(df)) / Math.sqrt(1 - r * r);
  return pt2(t, df);
}

export function spearman(x: number[], y: number[]): CorrResult {
  const rx = rank(x).ranks, ry = rank(y).ranks;
  const r = pearson(rx, ry).r;
  return { r, p: corrP(r, x.length - 2), n: x.length };
}

/**
 * Kendall tau-b. Signifikansi seperti SPSS: z = S / sqrt(var(S)) dengan koreksi ties
 * (rumus varians lengkap Kendall untuk data dengan nilai kembar).
 */
export function kendallTauB(x: number[], y: number[]): CorrResult & { S: number } {
  const n = x.length;
  let S = 0;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const a = Math.sign(x[i] - x[j]);
      const b = Math.sign(y[i] - y[j]);
      S += a * b;
    }
  const tiesX = rank(x).tieGroups, tiesY = rank(y).tieGroups;
  const n0 = (n * (n - 1)) / 2;
  const n1 = sum(tiesX.map((t) => (t * (t - 1)) / 2));
  const n2 = sum(tiesY.map((t) => (t * (t - 1)) / 2));
  const tau = S / Math.sqrt((n0 - n1) * (n0 - n2));
  const v0 = n * (n - 1) * (2 * n + 5);
  const vt = sum(tiesX.map((t) => t * (t - 1) * (2 * t + 5)));
  const vu = sum(tiesY.map((t) => t * (t - 1) * (2 * t + 5)));
  const v1 = (sum(tiesX.map((t) => t * (t - 1))) * sum(tiesY.map((t) => t * (t - 1)))) / (2 * n * (n - 1));
  const v2 = (sum(tiesX.map((t) => t * (t - 1) * (t - 2))) * sum(tiesY.map((t) => t * (t - 1) * (t - 2)))) / (9 * n * (n - 1) * (n - 2));
  const varS = (v0 - vt - vu) / 18 + v1 + v2;
  const z = S / Math.sqrt(varS);
  return { r: tau, p: Math.min(1, 2 * pnorm(-Math.abs(z))), n, S };
}

/** Korelasi parsial X–Y mengontrol Z (bisa >1 kontrol) via invers matriks korelasi. */
export function partialCorrelation(vars: number[][], controls: number[][]): { r: number[][]; p: number[][]; df: number } {
  const all = [...vars, ...controls];
  const k = all.length;
  const R = all.map((a) => all.map((b) => pearson(a, b).r));
  const n = vars[0].length;
  const m = vars.length;
  const r: number[][] = Array.from({ length: m }, () => new Array(m).fill(1));
  const p: number[][] = Array.from({ length: m }, () => new Array(m).fill(0));
  const df = n - 2 - controls.length;
  for (let i = 0; i < m; i++)
    for (let j = 0; j < m; j++) {
      if (i === j) continue;
      const idx = [i, j, ...controls.map((_, c) => m + c)];
      const sub = idx.map((a) => idx.map((b) => R[a][b]));
      const P = inverse(sub);
      const pr = -P[0][1] / Math.sqrt(P[0][0] * P[1][1]);
      r[i][j] = pr;
      p[i][j] = corrP(pr, df);
    }
  void k;
  return { r, p, df };
}
