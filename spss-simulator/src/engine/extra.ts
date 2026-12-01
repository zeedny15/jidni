// Statistik tambahan: ukuran asosiasi ordinal/kappa/eta, Cochran-Mantel-Haenszel, uji nonparametrik lain,
// regresi bertahap (stepwise/forward/backward), logistik forward/backward LR, dan Curve Estimation.
import { pnorm, pchisqUpper, pfUpper, qnorm, lnChoose } from './distributions';
import { linearRegression } from './regression';
import { mean, median, sum, modes } from './descriptives';
import { logisticRegression } from './regression';
import { inverse } from './matrix';

// ---------------------------------- Ordinal measures ----------------------------------
export interface Measure { value: number; ase: number; t: number; p: number }
export interface OrdinalMeasures {
  gamma: Measure;
  tauB: Measure;
  tauC: Measure;
  somersSym: Measure;
  somersRowDep: Measure; // baris sebagai dependen
  somersColDep: Measure; // kolom sebagai dependen
  spearman: number;
}

export function ordinalMeasures(t: number[][]): OrdinalMeasures {
  const R = t.length, C = t[0].length;
  const N = sum(t.map((r) => sum(r)));
  const rowT = t.map((r) => sum(r));
  const colT = t[0].map((_, j) => sum(t.map((r) => r[j])));
  const Cc: number[][] = t.map(() => new Array(C).fill(0));
  const Dd: number[][] = t.map(() => new Array(C).fill(0));
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
    let c = 0, d = 0;
    for (let h = 0; h < R; h++) for (let k = 0; k < C; k++) {
      if ((h < i && k < j) || (h > i && k > j)) c += t[h][k];
      if ((h < i && k > j) || (h > i && k < j)) d += t[h][k];
    }
    Cc[i][j] = c; Dd[i][j] = d;
  }
  let P = 0, Q = 0;
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { P += t[i][j] * Cc[i][j]; Q += t[i][j] * Dd[i][j]; }
  const S2 = (f: (i: number, j: number) => number) => { let s = 0; for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) s += t[i][j] * f(i, j) ** 2; return s; };
  const dij = (i: number, j: number) => Cc[i][j] - Dd[i][j];
  const base0 = S2(dij) - ((P - Q) ** 2) / N;
  const mk = (value: number, ase: number, ase0: number): Measure => { const T = value / ase0; return { value, ase, t: T, p: 2 * pnorm(-Math.abs(T)) }; };
  // Gamma
  const g = (P - Q) / (P + Q);
  const gAse = (4 / (P + Q) ** 2) * Math.sqrt(S2((i, j) => Q * Cc[i][j] - P * Dd[i][j]));
  const gAse0 = (2 / (P + Q)) * Math.sqrt(base0);
  // Tau-b
  const Dr = N * N - sum(rowT.map((x) => x * x));
  const Dc = N * N - sum(colT.map((x) => x * x));
  const tb = (P - Q) / Math.sqrt(Dr * Dc);
  let tbS = 0;
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const v = rowT[i] * Dc + colT[j] * Dr; tbS += t[i][j] * (2 * Math.sqrt(Dr * Dc) * dij(i, j) + tb * v) ** 2; }
  const tbAse = (1 / (Dr * Dc)) * Math.sqrt(Math.max(0, tbS - N ** 3 * tb * tb * (Dr + Dc) ** 2));
  const tbAse0 = (2 / Math.sqrt(Dr * Dc)) * Math.sqrt(base0);
  // Tau-c
  const qm = Math.min(R, C);
  const tc = (qm * (P - Q)) / (N * N * (qm - 1));
  const tcAse = ((2 * qm) / ((qm - 1) * N * N)) * Math.sqrt(base0);
  // Somers' d
  const dCR = (P - Q) / Dr; // kolom dependen
  const dCRase = (2 / (Dr * Dr)) * Math.sqrt(S2((i, j) => Dr * dij(i, j) - (P - Q) * (N - rowT[i])));
  const dRC = (P - Q) / Dc; // baris dependen
  const dRCase = (2 / (Dc * Dc)) * Math.sqrt(S2((i, j) => Dc * dij(i, j) - (P - Q) * (N - colT[j])));
  const dS = (P - Q) / ((Dr + Dc) / 2);
  const dSase = (4 / (Dr + Dc) ** 2) * Math.sqrt(S2((i, j) => (Dr + Dc) * dij(i, j) - (P - Q) * (2 * N - rowT[i] - colT[j])));
  // Spearman (skor rank rata-rata kategori)
  const rr: number[] = []; let cum = 0; rowT.forEach((x) => { rr.push(cum + (x + 1) / 2); cum += x; });
  const cr: number[] = []; cum = 0; colT.forEach((x) => { cr.push(cum + (x + 1) / 2); cum += x; });
  let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const w = t[i][j]; sx += w * rr[i]; sy += w * cr[j]; sxx += w * rr[i] ** 2; syy += w * cr[j] ** 2; sxy += w * rr[i] * cr[j]; }
  const sp = (sxy - (sx * sy) / N) / Math.sqrt((sxx - (sx * sx) / N) * (syy - (sy * sy) / N));
  return {
    gamma: mk(g, gAse, gAse0), tauB: mk(tb, tbAse, tbAse0), tauC: mk(tc, tcAse, tcAse),
    somersSym: mk(dS, dSase, (4 / (Dr + Dc)) * Math.sqrt(base0)),
    somersRowDep: mk(dRC, dRCase, (2 / Dc) * Math.sqrt(base0)),
    somersColDep: mk(dCR, dCRase, (2 / Dr) * Math.sqrt(base0)),
    spearman: sp,
  };
}

/** Cohen's kappa (tabel persegi dengan kategori sama). */
export function cohenKappa(t: number[][]): Measure {
  const k = t.length;
  const N = sum(t.map((r) => sum(r)));
  const p = t.map((r) => r.map((v) => v / N));
  const pr = p.map((r) => sum(r));
  const pc = p[0].map((_, j) => sum(p.map((r) => r[j])));
  const Po = sum(p.map((r, i) => r[i]));
  const Pe = sum(pr.map((v, i) => v * pc[i]));
  const kap = (Po - Pe) / (1 - Pe);
  let a = 0, b = 0;
  for (let i = 0; i < k; i++) a += p[i][i] * (1 - (pr[i] + pc[i]) * (1 - kap)) ** 2;
  for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) if (i !== j) b += p[i][j] * (pc[i] + pr[j]) ** 2;
  const ase = Math.sqrt(Math.max(0, (a + (1 - kap) ** 2 * b - (kap - Pe * (1 - kap)) ** 2)) / (N * (1 - Pe) ** 2));
  const ase0 = Math.sqrt(Math.max(0, Pe + Pe * Pe - sum(pr.map((v, i) => v * pc[i] * (v + pc[i])))) / (N * (1 - Pe) ** 2));
  const T = kap / ase0;
  return { value: kap, ase, t: T, p: 2 * pnorm(-Math.abs(T)) };
}

/** Eta: variabel kategorik (grup) vs skor numerik. */
export function eta(groups: number[][]): number {
  const all = groups.flat();
  const m = mean(all);
  const sst = sum(all.map((v) => (v - m) ** 2));
  const ssw = sum(groups.map((g) => { const gm = mean(g); return sum(g.map((v) => (v - gm) ** 2)); }));
  return Math.sqrt(1 - ssw / sst);
}

export interface CMHResult {
  cochran: { chi2: number; p: number };
  mh: { chi2: number; p: number };
  breslowDay: { chi2: number; df: number; p: number };
  tarone: { chi2: number; df: number; p: number };
  or: number; lnOr: number; seLnOr: number; orLow: number; orHigh: number; lnLow: number; lnHigh: number; pOr: number;
}

/** Statistik Cochran-Mantel-Haenszel untuk K tabel 2×2 (layer). */
export function cmh(tables: number[][][], ci = 0.95): CMHResult {
  let num = 0, den = 0, varSum = 0, eSum = 0, aSum = 0, Rs = 0, Ss = 0, PR = 0, PSQR = 0, QS = 0;
  const strata = tables.filter((t) => sum(t.map((r) => sum(r))) > 1);
  for (const t of strata) {
    const [[a, b], [c, d]] = t;
    const n = a + b + c + d;
    const r1 = a + b, r2 = c + d, c1 = a + c, c2 = b + d;
    const e = (r1 * c1) / n;
    const v = (r1 * r2 * c1 * c2) / (n * n * (n - 1));
    eSum += e; aSum += a; varSum += v;
    num += (a * d) / n; den += (b * c) / n;
    const R = (a * d) / n, S = (b * c) / n, P = (a + d) / n, Q = (b + c) / n;
    Rs += R; Ss += S; PR += P * R; PSQR += P * S + Q * R; QS += Q * S;
  }
  const orMH = num / den;
  const seLn = Math.sqrt(PR / (2 * Rs * Rs) + PSQR / (2 * Rs * Ss) + QS / (2 * Ss * Ss));
  const z = qnorm(1 - (1 - ci) / 2);
  const ln = Math.log(orMH);
  // Cochran (tanpa koreksi, varians n): Σ(a-e)² / Σ r1 r2 c1 c2 / n³
  let vC = 0;
  for (const t of strata) { const [[a, b], [c, d]] = t; const n = a + b + c + d; vC += ((a + b) * (c + d) * (a + c) * (b + d)) / (n ** 3); }
  const cochran = (aSum - eSum) ** 2 / vC;
  const mhChi = (Math.max(0, Math.abs(aSum - eSum) - 0.5)) ** 2 / varSum;
  // Breslow-Day (+ Tarone)
  let bd = 0, tSumDiff = 0, tSumVar = 0;
  for (const t of strata) {
    const [[a, b], [c, d]] = t;
    const r1 = a + b, r2 = c + d, c1 = a + c;
    // a* memenuhi a*(r2 − c1 + a*) / ((r1 − a*)(c1 − a*)) = OR_MH
    const A = 1 - orMH, B = r2 - c1 + orMH * (r1 + c1), Cq = -orMH * r1 * c1;
    let ea: number;
    if (Math.abs(A) < 1e-12) ea = -Cq / B;
    else {
      const disc = Math.sqrt(B * B - 4 * A * Cq);
      const lo = Math.max(0, c1 - r2), hi = Math.min(r1, c1);
      const s1 = (-B + disc) / (2 * A), s2 = (-B - disc) / (2 * A);
      ea = s1 >= lo - 1e-9 && s1 <= hi + 1e-9 ? s1 : s2;
    }
    const vb = c1 - ea, vc = r1 - ea, vd = r2 - c1 + ea;
    const va = 1 / (1 / ea + 1 / vb + 1 / vc + 1 / vd);
    bd += (a - ea) ** 2 / va;
    tSumDiff += a - ea; tSumVar += va;
    void d; void b; void c;
  }
  const K = strata.length;
  const tar = bd - (tSumDiff ** 2) / tSumVar;
  return {
    cochran: { chi2: cochran, p: pchisqUpper(cochran, 1) },
    mh: { chi2: mhChi, p: pchisqUpper(mhChi, 1) },
    breslowDay: { chi2: bd, df: K - 1, p: pchisqUpper(bd, K - 1) },
    tarone: { chi2: tar, df: K - 1, p: pchisqUpper(tar, K - 1) },
    or: orMH, lnOr: ln, seLnOr: seLn, orLow: Math.exp(ln - z * seLn), orHigh: Math.exp(ln + z * seLn), lnLow: ln - z * seLn, lnHigh: ln + z * seLn, pOr: 2 * pnorm(-Math.abs(ln / seLn)),
  };
}

// ---------------------------------- Nonparametric extra ----------------------------------
function binomCdf(k: number, n: number, p: number) {
  let s = 0;
  for (let i = 0; i <= k; i++) s += Math.exp(lnChoose(n, i) + i * Math.log(p) + (n - i) * Math.log(1 - p));
  return Math.min(1, s);
}

/** Uji binomial seperti SPSS: kategori 1 = nilai pertama (atau ≤ cut point). */
export function binomialTest(n1: number, n2: number, testProp: number) {
  const n = n1 + n2;
  const obs = n1 / n;
  let p: number, label: string;
  if (Math.abs(testProp - 0.5) < 1e-12) {
    const k = Math.min(n1, n2);
    p = Math.min(1, 2 * binomCdf(k, n, 0.5));
    label = 'Exact Sig. (2-tailed)';
  } else {
    p = obs <= testProp ? binomCdf(n1, n, testProp) : 1 - binomCdf(n1 - 1, n, testProp);
    label = 'Exact Sig. (1-tailed)';
  }
  return { n, obsProp1: obs, obsProp2: n2 / n, p, label };
}

/** Runs test (cut point median/mean/mode/custom). */
export function runsTest(x: number[], cut: 'median' | 'mean' | 'mode' | number) {
  const cp = cut === 'median' ? median(x) : cut === 'mean' ? mean(x) : cut === 'mode' ? modes(x)[0] : cut;
  const signs = x.map((v) => (v < cp ? 0 : 1));
  const n1 = signs.filter((s) => s === 0).length, n2 = signs.length - n1;
  let runs = signs.length ? 1 : 0;
  for (let i = 1; i < signs.length; i++) if (signs[i] !== signs[i - 1]) runs++;
  const n = n1 + n2;
  const mu = (2 * n1 * n2) / n + 1;
  const v = (2 * n1 * n2 * (2 * n1 * n2 - n)) / (n * n * (n - 1));
  const diff = runs - mu;
  const zc = n < 50 ? (Math.abs(diff) < 0.5 ? 0 : (diff > 0 ? diff - 0.5 : diff + 0.5)) : diff;
  const Z = zc / Math.sqrt(v);
  return { cut: cp, below: n1, above: n2, total: n, runs, Z, p: 2 * pnorm(-Math.abs(Z)) };
}

/** Cochran's Q untuk k variabel dikotomis berpasangan (nilai 0/1). */
export function cochranQ(cols: number[][]) {
  const k = cols.length, n = cols[0].length;
  const G = cols.map((c) => sum(c));
  const L = Array.from({ length: n }, (_, i) => sum(cols.map((c) => c[i])));
  const Gs = sum(G);
  const Q = ((k - 1) * (k * sum(G.map((g) => g * g)) - Gs * Gs)) / (k * Gs - sum(L.map((l) => l * l)));
  return { Q, df: k - 1, p: pchisqUpper(Q, k - 1), counts: G.map((g) => ({ one: g, zero: n - g })), n };
}

// ---------------------------------- Stepwise linear regression ----------------------------------
export interface StepModel { entered: string | null; removed: string | null; vars: number[]; reg: ReturnType<typeof linearRegression>; r2Change: number; fChange: number; df1: number; df2: number; pChange: number }
export interface Excluded { model: number; varIdx: number; betaIn: number; t: number; p: number; partial: number; tolerance: number }

/** Metode Stepwise/Forward/Backward berbasis probabilitas F (PIN 0,05; POUT 0,10 seperti SPSS). */
export function stepwiseRegression(y: number[], X: number[][], names: string[], method: 'stepwise' | 'forward' | 'backward', pin = 0.05, pout = 0.1, ci = 0.95) {
  const fit = (vars: number[]) => linearRegression(y, vars.map((v) => X[v]), vars.map((v) => names[v]), ci);
  const sst = sum(y.map((v) => (v - mean(y)) ** 2));
  const r2Of = (vars: number[]) => (vars.length ? fit(vars).R2 : 0);
  const n = y.length;
  const models: StepModel[] = [];
  const excluded: Excluded[] = [];
  const candidateStats = (cur: number[]) => X.map((_, v) => {
    if (cur.includes(v)) return null;
    const r = fit([...cur, v]);
    const c = r.coefs[r.coefs.length - 1];
    const r2c = r2Of(cur);
    const partial = Math.sign(c.t) * Math.sqrt((r.R2 - r2c) / (1 - r2c));
    return { v, t: c.t, p: c.p, betaIn: c.beta ?? 0, partial, tolerance: c.tolerance ?? 1 };
  }).filter(Boolean) as { v: number; t: number; p: number; betaIn: number; partial: number; tolerance: number }[];
  let cur: number[] = method === 'backward' ? X.map((_, i) => i) : [];
  const record = (entered: string | null, removed: string | null) => {
    const reg = fit(cur);
    const prevR2 = models.length ? models[models.length - 1].reg.R2 : method === 'backward' && !models.length ? 0 : 0;
    const prevK = models.length ? models[models.length - 1].vars.length : 0;
    const r2Change = reg.R2 - prevR2;
    const df1 = Math.abs(cur.length - prevK) || cur.length;
    const df2 = n - cur.length - 1;
    const fChange = (r2Change / df1) / ((1 - reg.R2) / df2);
    models.push({ entered, removed, vars: [...cur], reg, r2Change, fChange, df1, df2, pChange: pfUpper(Math.abs(fChange), df1, df2) });
    const ex = candidateStats(cur);
    ex.forEach((e) => excluded.push({ model: models.length, varIdx: e.v, betaIn: e.betaIn, t: e.t, p: e.p, partial: e.partial, tolerance: e.tolerance }));
  };
  if (method === 'backward') {
    record(null, null);
    for (let guard = 0; guard < X.length; guard++) {
      const reg = fit(cur);
      const worst = reg.coefs.slice(1).map((c, i) => ({ i, p: c.p })).sort((a, b) => b.p - a.p)[0];
      if (!worst || worst.p < pout) break;
      const removed = cur[worst.i];
      cur = cur.filter((v) => v !== removed);
      if (!cur.length) break;
      record(null, names[removed]);
    }
  } else {
    for (let guard = 0; guard < 2 * X.length + 2; guard++) {
      const cand = candidateStats(cur).filter((c) => c.tolerance > 1e-4);
      const best = cand.sort((a, b) => a.p - b.p)[0];
      if (!best || best.p > pin) break;
      cur = [...cur, best.v];
      record(names[best.v], null);
      if (method === 'stepwise') {
        const reg = fit(cur);
        const worst = reg.coefs.slice(1).map((c, i) => ({ i, p: c.p })).sort((a, b) => b.p - a.p)[0];
        if (worst && worst.p > pout && cur[worst.i] !== best.v) {
          const removed = cur[worst.i];
          cur = cur.filter((v) => v !== removed);
          record(null, names[removed]);
        }
      }
    }
  }
  void sst;
  return { models, excluded };
}

/** Logistik Forward LR / Backward LR (masuk: skor; keluar: likelihood ratio). */
export function logisticStepwise(y: number[], X: number[][], names: string[], method: 'forwardLR' | 'backwardLR', weights?: number[], pin = 0.05, pout = 0.1) {
  const fit = (vars: number[]) => logisticRegression(y, vars.map((v) => X[v]), vars.map((v) => names[v]), weights);
  const w = weights ?? y.map(() => 1);
  const steps: { vars: number[]; action: string; fit: ReturnType<typeof logisticRegression> | null; chi2Step: number; dfStep: number; pStep: number }[] = [];
  let cur: number[] = method === 'backwardLR' ? X.map((_, i) => i) : [];
  const ll = (vars: number[]) => (vars.length ? fit(vars).model2LL : fit([]).null2LL);
  const score = (vars: number[], v: number) => {
    // skor uji untuk penambahan variabel v pada model `vars`
    const f = vars.length ? fit(vars) : null;
    const p = f ? f.probs : y.map(() => sum(y.map((yy, i) => yy * w[i])) / sum(w));
    const Z = y.map((_, i) => [1, ...vars.map((c) => X[c][i])]);
    const W = p.map((pi, i) => w[i] * pi * (1 - pi));
    const U = sum(y.map((yi, i) => w[i] * (yi - p[i]) * X[v][i]));
    const ZtWZ = Z[0].map((_, a) => Z[0].map((__, b) => sum(Z.map((r, i) => W[i] * r[a] * r[b]))));
    const ZtWx = Z[0].map((_, a) => sum(Z.map((r, i) => W[i] * r[a] * X[v][i])));
    const inv = inverse(ZtWZ);
    const xWx = sum(X[v].map((x, i) => W[i] * x * x));
    const corr = sum(ZtWx.map((a, i) => a * sum(inv[i].map((m, j) => m * ZtWx[j]))));
    const s = (U * U) / (xWx - corr);
    return { s, p: pchisqUpper(s, 1) };
  };
  if (method === 'backwardLR') {
    steps.push({ vars: [...cur], action: 'Enter all', fit: fit(cur), chi2Step: NaN, dfStep: 0, pStep: NaN });
    for (let g = 0; g < X.length; g++) {
      const base = ll(cur);
      const tests = cur.map((v) => { const rest = cur.filter((x) => x !== v); const ch = ll(rest) - base; return { v, ch, p: pchisqUpper(ch, 1) }; });
      const worst = tests.sort((a, b) => b.p - a.p)[0];
      if (!worst || worst.p <= pout) break;
      cur = cur.filter((x) => x !== worst.v);
      steps.push({ vars: [...cur], action: `Removed: ${names[worst.v]}`, fit: cur.length ? fit(cur) : null, chi2Step: -worst.ch, dfStep: -1, pStep: worst.p });
      if (!cur.length) break;
    }
  } else {
    for (let g = 0; g < 2 * X.length; g++) {
      const cand = X.map((_, v) => v).filter((v) => !cur.includes(v)).map((v) => ({ v, ...score(cur, v) }));
      const best = cand.sort((a, b) => a.p - b.p)[0];
      if (!best || best.p > pin) break;
      const before = ll(cur);
      cur = [...cur, best.v];
      const after = ll(cur);
      steps.push({ vars: [...cur], action: `Entered: ${names[best.v]}`, fit: fit(cur), chi2Step: before - after, dfStep: 1, pStep: pchisqUpper(before - after, 1) });
      // pemeriksaan keluar (LR)
      const base = ll(cur);
      const tests = cur.map((v) => { const rest = cur.filter((x) => x !== v); const ch = ll(rest) - base; return { v, p: pchisqUpper(ch, 1), ch }; });
      const worst = tests.sort((a, b) => b.p - a.p)[0];
      if (worst && worst.p > pout && worst.v !== best.v) { cur = cur.filter((x) => x !== worst.v); steps.push({ vars: [...cur], action: `Removed: ${names[worst.v]}`, fit: fit(cur), chi2Step: -worst.ch, dfStep: -1, pStep: worst.p }); }
    }
  }
  return { steps };
}

// ---------------------------------- Curve estimation ----------------------------------
export type CurveModel = 'linear' | 'logarithmic' | 'inverse' | 'quadratic' | 'cubic' | 'compound' | 'power' | 's' | 'growth' | 'exponential';
export const CURVE_LABEL: Record<CurveModel, string> = { linear: 'Linear', logarithmic: 'Logarithmic', inverse: 'Inverse', quadratic: 'Quadratic', cubic: 'Cubic', compound: 'Compound', power: 'Power', s: 'S', growth: 'Growth', exponential: 'Exponential' };

export function curveEstimation(x: number[], y: number[], model: CurveModel) {
  const logY = ['compound', 'power', 's', 'growth', 'exponential'].includes(model);
  const ok = x.map((xi, i) => {
    if (logY && !(y[i] > 0)) return false;
    if ((model === 'logarithmic' || model === 'power') && !(xi > 0)) return false;
    if ((model === 'inverse' || model === 's') && xi === 0) return false;
    return true;
  });
  const xs = x.filter((_, i) => ok[i]), ys = y.filter((_, i) => ok[i]);
  const ty = logY ? ys.map(Math.log) : ys;
  let cols: number[][];
  switch (model) {
    case 'linear': case 'compound': case 'growth': case 'exponential': cols = [xs]; break;
    case 'logarithmic': case 'power': cols = [xs.map(Math.log)]; break;
    case 'inverse': case 's': cols = [xs.map((v) => 1 / v)]; break;
    case 'quadratic': cols = [xs, xs.map((v) => v * v)]; break;
    case 'cubic': cols = [xs, xs.map((v) => v * v), xs.map((v) => v ** 3)]; break;
  }
  const r = linearRegression(ty, cols, cols.map((_, i) => `b${i + 1}`));
  let b0 = r.coefs[0].B;
  let bs = r.coefs.slice(1).map((c) => c.B);
  if (model === 'compound') { b0 = Math.exp(b0); bs = [Math.exp(bs[0])]; }
  if (model === 'power' || model === 'exponential') b0 = Math.exp(b0);
  const predict = (v: number) => {
    switch (model) {
      case 'linear': return b0 + bs[0] * v;
      case 'logarithmic': return b0 + bs[0] * Math.log(v);
      case 'inverse': return b0 + bs[0] / v;
      case 'quadratic': return b0 + bs[0] * v + bs[1] * v * v;
      case 'cubic': return b0 + bs[0] * v + bs[1] * v * v + bs[2] * v ** 3;
      case 'compound': return b0 * Math.pow(bs[0], v);
      case 'power': return b0 * Math.pow(v, bs[0]);
      case 's': return Math.exp(b0 + bs[0] / v);
      case 'growth': return Math.exp(b0 + bs[0] * v);
      case 'exponential': return b0 * Math.exp(bs[0] * v);
    }
  };
  return { model, n: xs.length, r2: r.R2, F: r.F, df1: r.dfReg, df2: r.dfRes, p: r.p, b0, bs, predict, excluded: x.length - xs.length };
}
