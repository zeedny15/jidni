// ROC Curve, Factor Analysis (PCA / Principal Axis + Varimax), dan K-Means Cluster.
import { pnorm, qnorm, pchisqUpper, pfUpper } from './distributions';
import { eigenSym, det } from './linalg';
import { inverse } from './matrix';
import { mean, sd } from './descriptives';
import { pearson } from './correlation';

// ------------------------------- ROC -------------------------------
export interface ROCResult {
  nPos: number;
  nNeg: number;
  auc: number;
  se: number;
  p: number;
  low: number;
  high: number;
  points: { cutoff: number; sens: number; fpr: number }[];
  youden: { cutoff: number; sens: number; spec: number; J: number };
  ties: boolean;
}

/** ROC non-parametrik. Nilai uji lebih besar = lebih mengarah ke positif (default SPSS). */
export function rocCurve(score: number[], positive: boolean[], ci = 0.95, largerPositive = true): ROCResult {
  const s = largerPositive ? score : score.map((v) => -v);
  const pos = s.filter((_, i) => positive[i]);
  const neg = s.filter((_, i) => !positive[i]);
  const n1 = pos.length, n0 = neg.length;
  const psi = (a: number, b: number) => (a > b ? 1 : a === b ? 0.5 : 0);
  const V10 = pos.map((x) => neg.reduce((acc, y) => acc + psi(x, y), 0) / n0);
  const V01 = neg.map((y) => pos.reduce((acc, x) => acc + psi(x, y), 0) / n1);
  const A = mean(V10);
  const Q1 = mean(V01.map((v) => v * v));
  const Q2 = mean(V10.map((v) => v * v));
  const varA = (A * (1 - A) + (n1 - 1) * (Q1 - A * A) + (n0 - 1) * (Q2 - A * A)) / (n1 * n0);
  const se = Math.sqrt(Math.max(0, varA));
  const se0 = Math.sqrt((n1 + n0 + 1) / (12 * n1 * n0));
  const p = 2 * pnorm(-Math.abs((A - 0.5) / se0));
  const z = qnorm(1 - (1 - ci) / 2);
  const uniq = [...new Set(score)].sort((a, b) => a - b);
  const cuts = [uniq[0] - 1, ...uniq.slice(0, -1).map((v, i) => (v + uniq[i + 1]) / 2), uniq[uniq.length - 1] + 1];
  const points = cuts.map((c) => {
    const tp = score.filter((v, i) => positive[i] && (largerPositive ? v >= c : v <= c)).length;
    const fp = score.filter((v, i) => !positive[i] && (largerPositive ? v >= c : v <= c)).length;
    return { cutoff: c, sens: tp / n1, fpr: fp / n0 };
  });
  const best = points.reduce((b, q) => (q.sens - q.fpr > b.sens - b.fpr ? q : b), points[0]);
  return { nPos: n1, nNeg: n0, auc: A, se, p, low: Math.max(0, A - z * se), high: Math.min(1, A + z * se), points, youden: { cutoff: best.cutoff, sens: best.sens, spec: 1 - best.fpr, J: best.sens - best.fpr }, ties: pos.some((x) => neg.includes(x)) };
}

// ------------------------------- Factor analysis -------------------------------
export interface FactorResult {
  n: number;
  p: number;
  R: number[][];
  detR: number;
  kmo: number;
  msa: number[];
  antiImageCorr: number[][];
  bartlett: { chi2: number; df: number; p: number };
  eigen: number[];
  nFactors: number;
  communalities: { initial: number; extraction: number }[];
  loadings: number[][]; // p × m (belum dirotasi)
  extractionSS: number[];
  rotated: number[][] | null;
  rotationSS: number[] | null;
  transform: number[][] | null;
  iterations: number;
  method: 'pca' | 'paf';
}

function corrMatrix(cols: number[][]) {
  return cols.map((a) => cols.map((b) => pearson(a, b).r));
}

/** Varimax dengan normalisasi Kaiser (default SPSS). */
export function varimax(L: number[][], normalize = true, maxIter = 25, eps = 1e-5): { rotated: number[][]; T: number[][]; iterations: number } {
  const p = L.length, m = L[0].length;
  const h = L.map((r) => Math.sqrt(r.reduce((s, v) => s + v * v, 0)) || 1);
  let A = L.map((r, i) => r.map((v) => (normalize ? v / h[i] : v)));
  let T: number[][] = Array.from({ length: m }, (_, i) => Array.from({ length: m }, (_, j) => (i === j ? 1 : 0)));
  let it = 0;
  const crit = (M: number[][]) => { let s = 0; for (let j = 0; j < m; j++) { const col = M.map((r) => r[j] * r[j]); const mu = col.reduce((a, b) => a + b, 0) / p; s += col.reduce((a, b) => a + (b - mu) ** 2, 0); } return s; };
  let prev = crit(A);
  for (it = 1; it <= maxIter; it++) {
    for (let a = 0; a < m - 1; a++)
      for (let b = a + 1; b < m; b++) {
        let A1 = 0, B1 = 0, C1 = 0, D1 = 0;
        for (let i = 0; i < p; i++) {
          const x = A[i][a], y = A[i][b];
          const u = x * x - y * y, v = 2 * x * y;
          A1 += u; B1 += v; C1 += u * u - v * v; D1 += 2 * u * v;
        }
        const num = D1 - (2 * A1 * B1) / p;
        const den = C1 - (A1 * A1 - B1 * B1) / p;
        const phi = Math.atan2(num, den) / 4;
        if (Math.abs(phi) < 1e-12) continue;
        const c = Math.cos(phi), s = Math.sin(phi);
        for (let i = 0; i < p; i++) { const x = A[i][a], y = A[i][b]; A[i][a] = c * x + s * y; A[i][b] = -s * x + c * y; }
        for (let i = 0; i < m; i++) { const x = T[i][a], y = T[i][b]; T[i][a] = c * x + s * y; T[i][b] = -s * x + c * y; }
      }
    const cur = crit(A);
    if (Math.abs(cur - prev) < eps) break;
    prev = cur;
  }
  A = A.map((r, i) => r.map((v) => (normalize ? v * h[i] : v)));
  return { rotated: A, T, iterations: Math.min(it, maxIter) };
}

export function factorAnalysis(cols: number[][], opts: { method?: 'pca' | 'paf'; nFactors?: number; minEigen?: number; rotation?: 'none' | 'varimax' } = {}): FactorResult {
  const p = cols.length, n = cols[0].length;
  const R = corrMatrix(cols);
  const Ri = inverse(R);
  const detR = det(R);
  const partial = R.map((_, i) => R.map((__, j) => (i === j ? 1 : -Ri[i][j] / Math.sqrt(Ri[i][i] * Ri[j][j]))));
  let r2 = 0, q2 = 0;
  const msa = R.map((_, i) => { let a = 0, b = 0; for (let j = 0; j < p; j++) if (i !== j) { a += R[i][j] ** 2; b += partial[i][j] ** 2; } r2 += a; q2 += b; return a / (a + b); });
  const kmo = r2 / (r2 + q2);
  const antiImageCorr = partial.map((r, i) => r.map((v, j) => (i === j ? msa[i] : v)));
  const bdf = (p * (p - 1)) / 2;
  const bchi = -(n - 1 - (2 * p + 5) / 6) * Math.log(detR);
  const ev = eigenSym(R);
  const nF = opts.nFactors ?? Math.max(1, ev.values.filter((v) => v > (opts.minEigen ?? 1)).length);
  const method = opts.method ?? 'pca';
  let loadings: number[][];
  let initComm: number[];
  let iterations = 0;
  const fixSign = (L: number[][]) => { for (let j = 0; j < L[0].length; j++) { const s = L.reduce((a, r) => a + r[j], 0); if (s < 0) L.forEach((r) => (r[j] = -r[j])); } return L; };
  if (method === 'pca') {
    initComm = new Array(p).fill(1);
    loadings = fixSign(R.map((_, i) => Array.from({ length: nF }, (_, j) => ev.vectors[i][j] * Math.sqrt(Math.max(0, ev.values[j])))));
  } else {
    initComm = Ri.map((r, i) => 1 - 1 / r[i]);
    let h = [...initComm];
    let L: number[][] = [];
    for (iterations = 1; iterations <= 100; iterations++) {
      const Rr = R.map((r, i) => r.map((v, j) => (i === j ? h[i] : v)));
      const e = eigenSym(Rr);
      L = R.map((_, i) => Array.from({ length: nF }, (_, j) => e.vectors[i][j] * Math.sqrt(Math.max(0, e.values[j]))));
      const nh = L.map((r) => r.reduce((s, v) => s + v * v, 0));
      const diff = Math.max(...nh.map((v, i) => Math.abs(v - h[i])));
      h = nh;
      if (diff < 0.001) break;
    }
    loadings = fixSign(L);
  }
  const extractionSS = Array.from({ length: nF }, (_, j) => loadings.reduce((s, r) => s + r[j] ** 2, 0));
  const communalities = loadings.map((r, i) => ({ initial: initComm[i], extraction: r.reduce((s, v) => s + v * v, 0) }));
  let rotated: number[][] | null = null, rotationSS: number[] | null = null, transform: number[][] | null = null;
  if ((opts.rotation ?? 'varimax') === 'varimax' && nF > 1) {
    const vr = varimax(loadings);
    rotated = fixSign(vr.rotated.map((r) => [...r]));
    rotationSS = Array.from({ length: nF }, (_, j) => rotated!.reduce((s, r) => s + r[j] ** 2, 0));
    transform = vr.T;
  }
  return { n, p, R, detR, kmo, msa, antiImageCorr, bartlett: { chi2: bchi, df: bdf, p: pchisqUpper(bchi, bdf) }, eigen: ev.values, nFactors: nF, communalities, loadings, extractionSS, rotated, rotationSS, transform, iterations, method };
}

// ------------------------------- K-Means -------------------------------
export interface KMeansResult {
  initial: number[][];
  final: number[][];
  history: number[][]; // perubahan pusat per iterasi
  membership: number[];
  distances: number[];
  counts: number[];
  anova: { F: number; df1: number; df2: number; p: number; msCluster: number; msError: number }[];
  between: number[][];
  iterations: number;
}

const dist = (a: number[], b: number[]) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0));

/** K-Means seperti SPSS QUICK CLUSTER: pemilihan pusat awal dari data, lalu iterasi (running means = no). */
export function kMeans(data: number[][], k: number, maxIter = 10, conv = 0): KMeansResult {
  const n = data.length;
  // pusat awal: k kasus pertama yang berbeda; ganti bila jarak kasus ke pusat terdekat > jarak dua pusat terdekat
  const centers: number[][] = [];
  for (const row of data) { if (centers.length >= k) break; if (!centers.some((c) => dist(c, row) === 0)) centers.push([...row]); }
  if (centers.length < k) throw new Error(`Hanya ada ${centers.length} kasus berbeda; tidak dapat membentuk ${k} cluster.`);
  for (let i = k; i < n; i++) {
    const x = data[i];
    const ds = centers.map((c) => dist(c, x));
    let minPair = Infinity, pa = 0, pb = 1;
    for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) { const d = dist(centers[a], centers[b]); if (d < minPair) { minPair = d; pa = a; pb = b; } }
    const nearest = ds.indexOf(Math.min(...ds));
    if (Math.min(...ds) > minPair) centers[ds[pa] < ds[pb] ? pa : pb] = [...x];
    else {
      const second = Math.min(...ds.filter((_, j) => j !== nearest));
      const minFromNearest = Math.min(...centers.map((c, j) => (j === nearest ? Infinity : dist(c, centers[nearest]))));
      if (second > minFromNearest) centers[nearest] = [...x];
    }
  }
  const initial = centers.map((c) => [...c]);
  let membership = new Array(n).fill(0);
  const history: number[][] = [];
  let it = 0;
  let cur = centers.map((c) => [...c]);
  for (it = 1; it <= maxIter; it++) {
    membership = data.map((x) => { const ds = cur.map((c) => dist(c, x)); return ds.indexOf(Math.min(...ds)); });
    const next = cur.map((c, j) => { const mem = data.filter((_, i) => membership[i] === j); return mem.length ? c.map((_, v) => mean(mem.map((r) => r[v]))) : c; });
    const change = next.map((c, j) => dist(c, cur[j]));
    history.push(change);
    cur = next;
    const minInit = Math.min(...initial.flatMap((a, i) => initial.map((b, j) => (i < j ? dist(a, b) : Infinity))));
    if (Math.max(...change) <= conv * minInit || Math.max(...change) === 0) break;
  }
  membership = data.map((x) => { const ds = cur.map((c) => dist(c, x)); return ds.indexOf(Math.min(...ds)); });
  const counts = cur.map((_, j) => membership.filter((m) => m === j).length);
  const anova = data[0].map((_, v) => {
    const groups = cur.map((_, j) => data.filter((_, i) => membership[i] === j).map((r) => r[v]));
    const all = data.map((r) => r[v]);
    const gm = mean(all);
    let ssb = 0, ssw = 0;
    groups.forEach((g) => { const m = mean(g); ssb += g.length * (m - gm) ** 2; g.forEach((x) => (ssw += (x - m) ** 2)); });
    const df1 = k - 1, df2 = n - k;
    const F = ssb / df1 / (ssw / df2);
    return { F, df1, df2, p: pfUpper(F, df1, df2), msCluster: ssb / df1, msError: ssw / df2 };
  });
  void sd;
  return { initial, final: cur, history, membership, distances: data.map((x, i) => dist(x, cur[membership[i]])), counts, anova, between: cur.map((a) => cur.map((b) => dist(a, b))), iterations: Math.min(it, maxIter) };
}
