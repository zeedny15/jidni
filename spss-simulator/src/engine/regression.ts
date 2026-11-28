import { pfUpper, pt2, qt, pchisqUpper, qnorm } from './distributions';
import { inverse, matmul, transpose, matvec } from './matrix';
import { mean, sd, sum } from './descriptives';

export interface CoefRow {
  name: string;
  B: number;
  se: number;
  beta: number | null;
  t: number;
  p: number;
  ciLow: number;
  ciHigh: number;
  tolerance: number | null;
  vif: number | null;
}
export interface LinearRegression {
  n: number;
  k: number;
  R: number;
  R2: number;
  adjR2: number;
  see: number;
  ssReg: number;
  ssRes: number;
  ssTot: number;
  dfReg: number;
  dfRes: number;
  msReg: number;
  msRes: number;
  F: number;
  p: number;
  coefs: CoefRow[];
  fitted: number[];
  residuals: number[];
  stdResiduals: number[];
  durbinWatson: number;
}

function olsCore(X: number[][], y: number[]) {
  const Xt = transpose(X);
  const XtX = matmul(Xt, X);
  const inv = inverse(XtX);
  const b = matvec(inv, matvec(Xt, y));
  return { b, inv };
}

/** Regresi linear OLS (metode Enter). X tanpa kolom konstanta. */
export function linearRegression(y: number[], Xcols: number[][], names: string[], ci = 0.95): LinearRegression {
  const n = y.length;
  const k = Xcols.length;
  const X = y.map((_, i) => [1, ...Xcols.map((c) => c[i])]);
  const { b, inv } = olsCore(X, y);
  const fitted = X.map((row) => row.reduce((s, x, j) => s + x * b[j], 0));
  const residuals = y.map((v, i) => v - fitted[i]);
  const my = mean(y);
  const ssTot = sum(y.map((v) => (v - my) ** 2));
  const ssRes = sum(residuals.map((e) => e * e));
  const ssReg = ssTot - ssRes;
  const dfReg = k, dfRes = n - k - 1;
  const msRes = ssRes / dfRes;
  const msReg = ssReg / dfReg;
  const F = msReg / msRes;
  const R2 = ssReg / ssTot;
  const tc = qt(1 - (1 - ci) / 2, dfRes);
  const sdy = sd(y);
  const coefs: CoefRow[] = b.map((B, j) => {
    const se = Math.sqrt(inv[j][j] * msRes);
    const t = B / se;
    let tolerance: number | null = null, vif: number | null = null, beta: number | null = null;
    if (j > 0) {
      beta = (B * sd(Xcols[j - 1])) / sdy;
      if (k > 1) {
        const others = Xcols.filter((_, c) => c !== j - 1);
        try {
          const sub = linearRegressionR2(Xcols[j - 1], others);
          tolerance = 1 - sub;
          vif = 1 / tolerance;
        } catch {
          tolerance = 0; vif = Infinity;
        }
      } else {
        tolerance = 1; vif = 1;
      }
    }
    return { name: j === 0 ? '(Constant)' : names[j - 1], B, se, beta, t, p: pt2(t, dfRes), ciLow: B - tc * se, ciHigh: B + tc * se, tolerance, vif };
  });
  let dwNum = 0;
  for (let i = 1; i < n; i++) dwNum += (residuals[i] - residuals[i - 1]) ** 2;
  const see = Math.sqrt(msRes);
  return {
    n, k, R: Math.sqrt(Math.max(0, R2)), R2, adjR2: 1 - ((1 - R2) * (n - 1)) / dfRes, see,
    ssReg, ssRes, ssTot, dfReg, dfRes, msReg, msRes, F, p: pfUpper(F, dfReg, dfRes), coefs,
    fitted, residuals, stdResiduals: residuals.map((e) => e / see), durbinWatson: dwNum / ssRes,
  };
}

function linearRegressionR2(y: number[], Xcols: number[][]): number {
  const X = y.map((_, i) => [1, ...Xcols.map((c) => c[i])]);
  const { b } = olsCore(X, y);
  const my = mean(y);
  let ssr = 0, sst = 0;
  y.forEach((v, i) => {
    const f = X[i].reduce((s, x, j) => s + x * b[j], 0);
    ssr += (v - f) ** 2;
    sst += (v - my) ** 2;
  });
  return 1 - ssr / sst;
}

// ------------------- Regresi logistik biner -------------------
export interface LogisticCoef {
  name: string;
  B: number;
  se: number;
  wald: number;
  df: number;
  p: number;
  expB: number;
  ciLow: number;
  ciHigh: number;
}
export interface LogisticResult {
  n: number;
  iterations: number;
  converged: boolean;
  null2LL: number;
  model2LL: number;
  chi2: number;
  df: number;
  p: number;
  coxSnell: number;
  nagelkerke: number;
  coefs: LogisticCoef[];
  probs: number[];
  classification: { cut: number; table: [[number, number], [number, number]]; pct0: number; pct1: number; overall: number };
  block0: { pct0: number; pct1: number; overall: number; B: number; se: number; wald: number; p: number; expB: number };
  hosmer: { chi2: number; df: number; p: number; groups: { obs1: number; exp1: number; obs0: number; exp0: number; total: number }[] } | null;
}

/** Newton-Raphson (IRLS) dengan bobot frekuensi. y bernilai 0/1. */
export function logisticRegression(y: number[], Xcols: number[][], names: string[], weights?: number[], ci = 0.95, cut = 0.5): LogisticResult {
  const n = y.length;
  const w = weights ?? new Array(n).fill(1);
  const X = y.map((_, i) => [1, ...Xcols.map((c) => c[i])]);
  const p = X[0].length;
  let b = new Array(p).fill(0);
  const W = sum(w);
  const ybar = sum(y.map((v, i) => v * w[i])) / W;
  b[0] = Math.log(ybar / (1 - ybar));
  const ll = (beta: number[]) => {
    let s = 0;
    for (let i = 0; i < n; i++) {
      const eta = X[i].reduce((a, x, j) => a + x * beta[j], 0);
      const pi = 1 / (1 + Math.exp(-eta));
      s += w[i] * (y[i] * Math.log(Math.max(pi, 1e-300)) + (1 - y[i]) * Math.log(Math.max(1 - pi, 1e-300)));
    }
    return s;
  };
  const null2LL = -2 * (W * (ybar * Math.log(ybar) + (1 - ybar) * Math.log(1 - ybar)));
  let iterations = 0, converged = false, info: number[][] = [];
  for (let it = 1; it <= 20; it++) {
    iterations = it;
    const grad = new Array(p).fill(0);
    const H = Array.from({ length: p }, () => new Array(p).fill(0));
    for (let i = 0; i < n; i++) {
      const eta = X[i].reduce((a, x, j) => a + x * b[j], 0);
      const pi = 1 / (1 + Math.exp(-eta));
      const r = w[i] * (y[i] - pi);
      const v = w[i] * pi * (1 - pi);
      for (let j = 0; j < p; j++) {
        grad[j] += r * X[i][j];
        for (let l = 0; l < p; l++) H[j][l] += v * X[i][j] * X[i][l];
      }
    }
    info = H;
    const step = matvec(inverse(H), grad);
    const nb = b.map((v, j) => v + step[j]);
    const change = Math.max(...step.map(Math.abs));
    b = nb;
    if (change < 0.001) { converged = true; break; }
  }
  // recompute information at final b
  const H = Array.from({ length: p }, () => new Array(p).fill(0));
  const probs: number[] = [];
  for (let i = 0; i < n; i++) {
    const eta = X[i].reduce((a, x, j) => a + x * b[j], 0);
    const pi = 1 / (1 + Math.exp(-eta));
    probs.push(pi);
    const v = w[i] * pi * (1 - pi);
    for (let j = 0; j < p; j++) for (let l = 0; l < p; l++) H[j][l] += v * X[i][j] * X[i][l];
  }
  void info;
  const cov = inverse(H);
  const model2LL = -2 * ll(b);
  const chi2 = null2LL - model2LL;
  const z = qnorm(1 - (1 - ci) / 2);
  const coefs: LogisticCoef[] = b.map((B, j) => {
    const se = Math.sqrt(cov[j][j]);
    const wald = (B / se) ** 2;
    return { name: j === 0 ? 'Constant' : names[j - 1], B, se, wald, df: 1, p: pchisqUpper(wald, 1), expB: Math.exp(B), ciLow: Math.exp(B - z * se), ciHigh: Math.exp(B + z * se) };
  });
  // pindahkan konstanta ke akhir (urutan SPSS)
  const constant = coefs.shift()!;
  coefs.push(constant);
  const coxSnell = 1 - Math.exp(-chi2 / W);
  const maxCS = 1 - Math.exp(-null2LL / W);
  // Klasifikasi
  const tab: [[number, number], [number, number]] = [[0, 0], [0, 0]];
  for (let i = 0; i < n; i++) tab[y[i]][probs[i] >= cut ? 1 : 0] += w[i];
  const pct0 = (100 * tab[0][0]) / (tab[0][0] + tab[0][1]);
  const pct1 = (100 * tab[1][1]) / (tab[1][0] + tab[1][1]);
  const overall = (100 * (tab[0][0] + tab[1][1])) / W;
  const n1 = sum(y.map((v, i) => v * w[i]));
  const b0 = Math.log(n1 / (W - n1));
  const se0 = Math.sqrt(1 / n1 + 1 / (W - n1));
  const pred1 = ybar >= cut;
  return {
    n: W, iterations, converged, null2LL, model2LL, chi2, df: p - 1, p: pchisqUpper(chi2, p - 1),
    coxSnell, nagelkerke: coxSnell / maxCS, coefs, probs,
    classification: { cut, table: tab, pct0, pct1, overall },
    block0: { pct0: pred1 ? 0 : 100, pct1: pred1 ? 100 : 0, overall: (100 * (pred1 ? n1 : W - n1)) / W, B: b0, se: se0, wald: (b0 / se0) ** 2, p: pchisqUpper((b0 / se0) ** 2, 1), expB: Math.exp(b0) },
    hosmer: hosmerLemeshow(y, probs, w),
  };
}

/** Uji Hosmer-Lemeshow: 10 kelompok berdasarkan desil peluang (kasus dengan peluang sama tidak dipisah). */
function hosmerLemeshow(y: number[], probs: number[], w: number[]) {
  const idx = probs.map((p, i) => i).sort((a, b) => probs[a] - probs[b]);
  const W = sum(w);
  // kelompokkan pola dengan peluang sama
  const patterns: { p: number; obs1: number; tot: number }[] = [];
  for (const i of idx) {
    const last = patterns[patterns.length - 1];
    if (last && Math.abs(last.p - probs[i]) < 1e-10) { last.obs1 += y[i] * w[i]; last.tot += w[i]; }
    else patterns.push({ p: probs[i], obs1: y[i] * w[i], tot: w[i] });
  }
  const groups: { obs1: number; exp1: number; obs0: number; exp0: number; total: number }[] = [];
  let cum = 0, g = { obs1: 0, exp1: 0, obs0: 0, exp0: 0, total: 0 };
  let gi = 1;
  for (const pt of patterns) {
    g.obs1 += pt.obs1; g.exp1 += pt.p * pt.tot; g.obs0 += pt.tot - pt.obs1; g.exp0 += (1 - pt.p) * pt.tot; g.total += pt.tot;
    cum += pt.tot;
    if (cum >= (gi * W) / 10 - 1e-9) {
      groups.push(g);
      g = { obs1: 0, exp1: 0, obs0: 0, exp0: 0, total: 0 };
      while (cum >= (gi * W) / 10 - 1e-9) gi++;
    }
  }
  if (g.total > 0) groups.push(g);
  if (groups.length < 3) return null;
  let chi2 = 0;
  for (const gr of groups) {
    if (gr.exp1 > 0) chi2 += (gr.obs1 - gr.exp1) ** 2 / gr.exp1;
    if (gr.exp0 > 0) chi2 += (gr.obs0 - gr.exp0) ** 2 / gr.exp0;
  }
  const df = groups.length - 2;
  return { chi2, df, p: pchisqUpper(chi2, df), groups };
}
