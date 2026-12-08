// Mesin statistik inti. Rumus mengikuti dokumentasi "IBM SPSS Statistics Algorithms".
// Divalidasi terhadap scipy.stats pada tests/stats.test.ts.
import { chiSqSf, fSf, lfact, normCdf, normInv, normSf, tInv, tTwoTailed } from './dist';

export const sum = (x: number[]) => x.reduce((a, b) => a + b, 0);
export const mean = (x: number[]) => (x.length ? sum(x) / x.length : NaN);
export function variance(x: number[]): number {
  const n = x.length;
  if (n < 2) return NaN;
  const m = mean(x);
  let s = 0;
  for (const v of x) s += (v - m) * (v - m);
  return s / (n - 1);
}
export const sd = (x: number[]) => Math.sqrt(variance(x));
export const sortAsc = (x: number[]) => [...x].sort((a, b) => a - b);

/** Persentil metode HAVERAGE (default SPSS Explore & Frequencies): w = p(n+1). */
export function percentile(sorted: number[], p: number): number {
  const n = sorted.length;
  if (!n) return NaN;
  const w = p * (n + 1);
  const j = Math.floor(w);
  const g = w - j;
  if (j < 1) return sorted[0];
  if (j >= n) return sorted[n - 1];
  return (1 - g) * sorted[j - 1] + g * sorted[j];
}

export function median(x: number[]): number {
  return percentile(sortAsc(x), 0.5);
}

export interface Describe {
  n: number; mean: number; sd: number; variance: number; se: number;
  min: number; max: number; range: number; median: number; q1: number; q3: number; iqr: number;
  trimmed5: number; skew: number; seSkew: number; kurt: number; seKurt: number;
  ciLo: number; ciHi: number;
}

export function describe(x: number[]): Describe {
  const n = x.length;
  const s = sortAsc(x);
  const m = mean(x);
  const v = variance(x);
  const sdv = Math.sqrt(v);
  let m3 = 0, m4 = 0;
  for (const xi of x) { const d = xi - m; m3 += d ** 3; m4 += d ** 4; }
  const skew = n > 2 && sdv > 0 ? (n / ((n - 1) * (n - 2))) * (m3 / sdv ** 3) : NaN;
  const kurt = n > 3 && sdv > 0
    ? ((n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3))) * (m4 / sdv ** 4) - (3 * (n - 1) ** 2) / ((n - 2) * (n - 3))
    : NaN;
  const seSkew = n > 2 ? Math.sqrt((6 * n * (n - 1)) / ((n - 2) * (n + 1) * (n + 3))) : NaN;
  const seKurt = n > 3 ? 2 * seSkew * Math.sqrt((n * n - 1) / ((n - 3) * (n + 5))) : NaN;
  const se = sdv / Math.sqrt(n);
  const tq = n > 1 ? tInv(0.975, n - 1) : NaN;
  const q1 = percentile(s, 0.25), q3 = percentile(s, 0.75);
  return {
    n, mean: m, sd: sdv, variance: v, se, min: s[0], max: s[n - 1], range: s[n - 1] - s[0],
    median: percentile(s, 0.5), q1, q3, iqr: q3 - q1, trimmed5: trimmedMean(s, 0.05),
    skew, seSkew, kurt, seKurt, ciLo: m - tq * se, ciHi: m + tq * se,
  };
}

/** 5% trimmed mean versi SPSS (dengan pembobotan fraksional). */
export function trimmedMean(sorted: number[], alpha: number): number {
  const n = sorted.length;
  if (n === 0) return NaN;
  const tn = n * alpha;
  const k = Math.floor(tn);
  const r = tn - k;
  if (n - 2 * k <= 1) return median(sorted);
  let s = (1 - r) * (sorted[k] + sorted[n - k - 1]);
  for (let i = k + 1; i < n - k - 1; i++) s += sorted[i];
  return s / (n * (1 - 2 * alpha));
}

/** Rank rata-rata untuk nilai yang sama (ties). Mengembalikan rank & daftar ukuran tie. */
export function rank(x: number[]): { ranks: number[]; ties: number[] } {
  const idx = x.map((v, i) => [v, i] as [number, number]).sort((a, b) => a[0] - b[0]);
  const ranks = new Array(x.length);
  const ties: number[] = [];
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const r = (i + j + 2) / 2;
    for (let k = i; k <= j; k++) ranks[idx[k][1]] = r;
    if (j > i) ties.push(j - i + 1);
    i = j + 1;
  }
  return { ranks, ties };
}

// ---------------------------------------------------------------- Normalitas
export interface NormalityResult { statistic: number; df: number; p: number; lowerBound?: boolean }

/** Kolmogorov-Smirnov dengan koreksi Lilliefors (seperti tabel "Tests of Normality" SPSS). */
export function lillieforsKS(x: number[]): NormalityResult {
  const n = x.length;
  const s = sortAsc(x);
  const m = mean(x), sdv = sd(x);
  let D = 0;
  for (let i = 0; i < n; i++) {
    const F = normCdf((s[i] - m) / sdv);
    D = Math.max(D, (i + 1) / n - F, F - i / n);
  }
  let Kd: number, nd: number;
  if (n <= 100) { Kd = D; nd = n; } else { Kd = D * (n / 100) ** 0.49; nd = 100; }
  let p = Math.exp(-7.01256 * Kd * Kd * (nd + 2.78019) + 2.99587 * Kd * Math.sqrt(nd + 2.78019) - 0.122119 + 0.974598 / Math.sqrt(nd) + 1.67997 / nd);
  if (p > 0.1) {
    const KK = (Math.sqrt(n) - 0.01 + 0.85 / Math.sqrt(n)) * D;
    if (KK <= 0.302) p = 1;
    else if (KK <= 0.5) p = 2.76773 - 19.828315 * KK + 80.709644 * KK ** 2 - 138.55152 * KK ** 3 + 81.218052 * KK ** 4;
    else if (KK <= 0.9) p = -4.901232 + 40.662806 * KK - 97.490286 * KK ** 2 + 94.029866 * KK ** 3 - 32.355711 * KK ** 4;
    else if (KK <= 1.31) p = 6.198765 - 19.558097 * KK + 18.732155 * KK ** 2 - 5.243088 * KK ** 3 + 0.536006 * KK ** 4;
    else p = 0;
  }
  p = Math.min(1, Math.max(0, p));
  // SPSS menampilkan .200* (batas bawah) bila p > 0.2
  if (p > 0.2) return { statistic: D, df: n, p: 0.2, lowerBound: true };
  return { statistic: D, df: n, p };
}

const poly = (c: number[], x: number) => c.reduce((acc, ci, i) => acc + ci * x ** i, 0);

/** Shapiro-Wilk W (algoritma Royston 1995, AS R94 — sama dengan SPSS & scipy). */
export function shapiroWilk(x: number[]): NormalityResult {
  const n = x.length;
  if (n < 3) return { statistic: NaN, df: n, p: NaN };
  const s = sortAsc(x);
  const nn2 = Math.floor(n / 2);
  const a = new Array(nn2 + 1).fill(0); // 1-indexed
  const c1 = [0, 0.221157, -0.147981, -2.07119, 4.434685, -2.706056];
  const c2 = [0, 0.042981, -0.293762, -1.752461, 5.682633, -3.582633];
  if (n === 3) a[1] = Math.SQRT1_2;
  else {
    const an25 = n + 0.25;
    const m = new Array(nn2 + 1).fill(0);
    let summ2 = 0;
    for (let i = 1; i <= nn2; i++) { m[i] = normInv((i - 0.375) / an25); summ2 += m[i] ** 2; }
    summ2 *= 2;
    const ssumm2 = Math.sqrt(summ2);
    const rsn = 1 / Math.sqrt(n);
    const a1 = poly(c1, rsn) - m[1] / ssumm2;
    let i1: number, fac: number;
    if (n > 5) {
      i1 = 3;
      const a2 = -m[2] / ssumm2 + poly(c2, rsn);
      fac = Math.sqrt((summ2 - 2 * m[1] ** 2 - 2 * m[2] ** 2) / (1 - 2 * a1 ** 2 - 2 * a2 ** 2));
      a[2] = a2;
    } else {
      i1 = 2;
      fac = Math.sqrt((summ2 - 2 * m[1] ** 2) / (1 - 2 * a1 ** 2));
    }
    a[1] = a1;
    for (let i = i1; i <= nn2; i++) a[i] = -m[i] / fac;
  }
  let num = 0;
  for (let i = 1; i <= nn2; i++) num += a[i] * (s[n - i] - s[i - 1]);
  const mu = mean(s);
  let ss = 0;
  for (const v of s) ss += (v - mu) ** 2;
  if (ss === 0) return { statistic: NaN, df: n, p: NaN };
  let w = (num * num) / ss;
  if (w > 1) w = 1;
  let pw: number;
  if (n === 3) {
    pw = 1.90985931710274 * (Math.asin(Math.sqrt(w)) - 1.0471975511966);
    pw = Math.max(0, Math.min(1, pw));
    return { statistic: w, df: n, p: pw };
  }
  const w1 = 1 - w;
  let y = Math.log(w1);
  const xx = Math.log(n);
  let mm: number, ssd: number;
  if (n <= 11) {
    const gamma = -2.273 + 0.459 * n;
    if (y >= gamma) return { statistic: w, df: n, p: 1e-99 };
    y = -Math.log(gamma - y);
    mm = poly([0.544, -0.39978, 0.025054, -6.714e-4], n);
    ssd = Math.exp(poly([1.3822, -0.77857, 0.062767, -0.0020322], n));
  } else {
    mm = poly([-1.5861, -0.31082, -0.083751, 0.0038915], xx);
    ssd = Math.exp(poly([-0.4803, -0.082676, 0.0030302], xx));
  }
  pw = normSf((y - mm) / ssd);
  return { statistic: w, df: n, p: pw };
}

// ---------------------------------------------------------------- Crosstab
export interface CrossResult {
  rowVals: number[]; colVals: number[]; counts: number[][]; expected: number[][];
  rowTot: number[]; colTot: number[]; N: number;
  pearson: { value: number; df: number; p: number };
  lr: { value: number; df: number; p: number };
  yates?: { value: number; df: number; p: number };
  fisher?: { p2: number; p1: number };
  linear?: { value: number; df: number; p: number };
  minExpected: number; cellsLt5: number; nCells: number;
  risk?: RiskResult;
}

export interface RiskResult {
  or: number; orLo: number; orHi: number;
  rr1: number; rr1Lo: number; rr1Hi: number;
  rr2: number; rr2Lo: number; rr2Hi: number;
}

export function fisherExact2x2(a: number, b: number, c: number, d: number): { p2: number; p1: number } {
  const r1 = a + b, r2 = c + d, c1 = a + c, N = a + b + c + d;
  const lo = Math.max(0, c1 - r2), hi = Math.min(r1, c1);
  const lp = (x: number) => lfact(r1) + lfact(r2) + lfact(c1) + lfact(N - c1) - lfact(N) - lfact(x) - lfact(r1 - x) - lfact(c1 - x) - lfact(r2 - c1 + x);
  const pObs = Math.exp(lp(a));
  let p2 = 0, pLe = 0, pGe = 0;
  for (let x = lo; x <= hi; x++) {
    const px = Math.exp(lp(x));
    if (px <= pObs * (1 + 1e-7)) p2 += px;
    if (x <= a) pLe += px;
    if (x >= a) pGe += px;
  }
  return { p2: Math.min(1, p2), p1: Math.min(1, Math.min(pLe, pGe)) };
}

export function riskEstimate(a: number, b: number, c: number, d: number, conf = 0.95): RiskResult | undefined {
  if (a === 0 || b === 0 || c === 0 || d === 0) return undefined;
  const z = normInv(1 - (1 - conf) / 2);
  const or = (a * d) / (b * c);
  const seOr = Math.sqrt(1 / a + 1 / b + 1 / c + 1 / d);
  const rr1 = a / (a + b) / (c / (c + d));
  const se1 = Math.sqrt(b / (a * (a + b)) + d / (c * (c + d)));
  const rr2 = b / (a + b) / (d / (c + d));
  const se2 = Math.sqrt(a / (b * (a + b)) + c / (d * (c + d)));
  return {
    or, orLo: or * Math.exp(-z * seOr), orHi: or * Math.exp(z * seOr),
    rr1, rr1Lo: rr1 * Math.exp(-z * se1), rr1Hi: rr1 * Math.exp(z * se1),
    rr2, rr2Lo: rr2 * Math.exp(-z * se2), rr2Hi: rr2 * Math.exp(z * se2),
  };
}

export function crosstab(rows: number[], cols: number[]): CrossResult {
  const rowVals = [...new Set(rows)].sort((a, b) => a - b);
  const colVals = [...new Set(cols)].sort((a, b) => a - b);
  const R = rowVals.length, C = colVals.length;
  const counts = rowVals.map(() => colVals.map(() => 0));
  for (let i = 0; i < rows.length; i++) counts[rowVals.indexOf(rows[i])][colVals.indexOf(cols[i])]++;
  const rowTot = counts.map((r) => sum(r));
  const colTot = colVals.map((_, j) => sum(counts.map((r) => r[j])));
  const N = sum(rowTot);
  const expected = counts.map((_, i) => colTot.map((ct) => (rowTot[i] * ct) / N));
  let chi = 0, g = 0, minE = Infinity, lt5 = 0;
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
    const o = counts[i][j], e = expected[i][j];
    chi += (o - e) ** 2 / e;
    if (o > 0) g += o * Math.log(o / e);
    minE = Math.min(minE, e);
    if (e < 5) lt5++;
  }
  const df = (R - 1) * (C - 1);
  const res: CrossResult = {
    rowVals, colVals, counts, expected, rowTot, colTot, N,
    pearson: { value: chi, df, p: chiSqSf(chi, df) },
    lr: { value: 2 * g, df, p: chiSqSf(2 * g, df) },
    minExpected: minE, cellsLt5: lt5, nCells: R * C,
  };
  if (R === 2 && C === 2) {
    const [[a, b], [c, d]] = counts;
    let y = 0;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const diff = Math.max(0, Math.abs(counts[i][j] - expected[i][j]) - 0.5);
      y += diff * diff / expected[i][j];
    }
    res.yates = { value: y, df: 1, p: chiSqSf(y, 1) };
    res.fisher = fisherExact2x2(a, b, c, d);
    res.risk = riskEstimate(a, b, c, d);
  }
  if (R >= 2 && C >= 2) {
    const r = pearsonR(rows, cols);
    if (isFinite(r)) {
      const lv = (N - 1) * r * r;
      res.linear = { value: lv, df: 1, p: chiSqSf(lv, 1) };
    }
  }
  return res;
}

// ---------------------------------------------------------------- Dua kelompok
export interface TTestResult {
  levene: { F: number; p: number; df1: number; df2: number };
  equal: { t: number; df: number; p: number; md: number; se: number; lo: number; hi: number };
  unequal: { t: number; df: number; p: number; md: number; se: number; lo: number; hi: number };
}

export function levene(groups: number[][]): { F: number; p: number; df1: number; df2: number } {
  const z = groups.map((g) => { const m = mean(g); return g.map((v) => Math.abs(v - m)); });
  const N = sum(groups.map((g) => g.length));
  const k = groups.length;
  const zbar = mean(z.flat());
  let between = 0, within = 0;
  z.forEach((zi) => {
    const mi = mean(zi);
    between += zi.length * (mi - zbar) ** 2;
    for (const v of zi) within += (v - mi) ** 2;
  });
  const F = ((N - k) * between) / ((k - 1) * within);
  return { F, p: fSf(F, k - 1, N - k), df1: k - 1, df2: N - k };
}

export function independentT(g1: number[], g2: number[]): TTestResult {
  const n1 = g1.length, n2 = g2.length;
  const m1 = mean(g1), m2 = mean(g2), v1 = variance(g1), v2 = variance(g2);
  const md = m1 - m2;
  const dfE = n1 + n2 - 2;
  const sp2 = ((n1 - 1) * v1 + (n2 - 1) * v2) / dfE;
  const seE = Math.sqrt(sp2 * (1 / n1 + 1 / n2));
  const tE = md / seE;
  const seU = Math.sqrt(v1 / n1 + v2 / n2);
  const tU = md / seU;
  const dfU = (v1 / n1 + v2 / n2) ** 2 / ((v1 / n1) ** 2 / (n1 - 1) + (v2 / n2) ** 2 / (n2 - 1));
  const qE = tInv(0.975, dfE), qU = tInv(0.975, dfU);
  return {
    levene: levene([g1, g2]),
    equal: { t: tE, df: dfE, p: tTwoTailed(tE, dfE), md, se: seE, lo: md - qE * seE, hi: md + qE * seE },
    unequal: { t: tU, df: dfU, p: tTwoTailed(tU, dfU), md, se: seU, lo: md - qU * seU, hi: md + qU * seU },
  };
}

export interface PairedResult {
  n: number; md: number; sd: number; se: number; lo: number; hi: number; t: number; df: number; p: number; r: number; rP: number;
}
export function pairedT(x: number[], y: number[]): PairedResult {
  const d = x.map((v, i) => v - y[i]);
  const n = d.length;
  const md = mean(d), s = sd(d), se = s / Math.sqrt(n);
  const t = md / se, q = tInv(0.975, n - 1);
  const r = pearsonR(x, y);
  return { n, md, sd: s, se, lo: md - q * se, hi: md + q * se, t, df: n - 1, p: tTwoTailed(t, n - 1), r, rP: corrP(r, n) };
}

export interface MWResult {
  n1: number; n2: number; meanRank1: number; meanRank2: number; sumRank1: number; sumRank2: number;
  U: number; W: number; Z: number; p: number; exactP?: number;
}

export function mannWhitney(g1: number[], g2: number[]): MWResult {
  const n1 = g1.length, n2 = g2.length, N = n1 + n2;
  const { ranks, ties } = rank([...g1, ...g2]);
  const R1 = sum(ranks.slice(0, n1)), R2 = sum(ranks.slice(n1));
  const U1 = R1 - (n1 * (n1 + 1)) / 2;
  const U2 = n1 * n2 - U1;
  const U = Math.min(U1, U2);
  // W = jumlah rank kelompok dengan n lebih kecil; jika n sama, kelompok pertama.
  const W = n1 < n2 ? R1 : n2 < n1 ? R2 : R1;
  const tieSum = sum(ties.map((t) => t ** 3 - t));
  const varU = ((n1 * n2) / (N * (N - 1))) * ((N ** 3 - N) / 12 - tieSum / 12);
  const Z = (U - (n1 * n2) / 2) / Math.sqrt(varU);
  const res: MWResult = {
    n1, n2, meanRank1: R1 / n1, meanRank2: R2 / n2, sumRank1: R1, sumRank2: R2, U, W, Z, p: 2 * normCdf(-Math.abs(Z)),
  };
  if (N <= 40 && ties.length === 0) res.exactP = exactMWp(n1, n2, U);
  return res;
}

/** Exact Sig. [2*(1-tailed Sig.)] untuk sampel kecil tanpa ties. */
function exactMWp(n1: number, n2: number, U: number): number {
  // distribusi U via rekursi jumlah cara
  const maxU = n1 * n2;
  let prev: number[][] = [];
  // f(i,j,u) = f(i-1,j,u-j) + f(i,j-1,u)
  const f: number[][][] = [];
  for (let i = 0; i <= n1; i++) {
    f[i] = [];
    for (let j = 0; j <= n2; j++) {
      f[i][j] = new Array(maxU + 1).fill(0);
      if (i === 0 || j === 0) { f[i][j][0] = 1; continue; }
      for (let u = 0; u <= i * j; u++) {
        f[i][j][u] = (u - j >= 0 ? f[i - 1][j][u - j] : 0) + f[i][j - 1][u];
      }
    }
  }
  prev = f[n1];
  const dist = prev[n2];
  const total = sum(dist);
  let cum = 0;
  for (let u = 0; u <= Math.floor(U); u++) cum += dist[u];
  return Math.min(1, (2 * cum) / total);
}

// ---------------------------------------------------------------- Korelasi
export function pearsonR(x: number[], y: number[]): number {
  const mx = mean(x), my = mean(y);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < x.length; i++) {
    const dx = x[i] - mx, dy = y[i] - my;
    sxy += dx * dy; sxx += dx * dx; syy += dy * dy;
  }
  return sxy / Math.sqrt(sxx * syy);
}

export function corrP(r: number, n: number): number {
  if (n < 3) return NaN;
  if (Math.abs(r) >= 1) return 0;
  const t = r * Math.sqrt((n - 2) / (1 - r * r));
  return tTwoTailed(t, n - 2);
}

export function spearmanRho(x: number[], y: number[]): number {
  return pearsonR(rank(x).ranks, rank(y).ranks);
}
