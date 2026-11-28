import { pnorm, pchisqUpper } from './distributions';
import { rank, sum } from './descriptives';

export interface MannWhitney {
  n1: number;
  n2: number;
  meanRank1: number;
  meanRank2: number;
  sumRank1: number;
  sumRank2: number;
  U: number;
  W: number;
  Z: number;
  p: number;
  exactP: number | null;
  hasTies: boolean;
  r: number;
}

/** Distribusi eksak U (tanpa ties) via rekursi jumlah cara. Mengembalikan P(U <= u). */
function exactUcdf(u: number, n1: number, n2: number): number {
  // f(i,j,k): jumlah susunan dengan U = k
  const maxU = n1 * n2;
  let prev: number[][] = [];
  // DP over n2 for fixed n1 using standard recursion counts c[m][n][u]
  const memo = new Map<string, number[]>();
  const counts = (m: number, n: number): number[] => {
    const key = m + ',' + n;
    const got = memo.get(key);
    if (got) return got;
    let res: number[];
    if (m === 0 || n === 0) res = [1];
    else {
      const a = counts(m - 1, n);
      const b = counts(m, n - 1);
      res = new Array(m * n + 1).fill(0);
      // U(m,n) = U(m-1,n) + n  (jika elemen terbesar dari grup m)  atau U(m, n-1)
      for (let k = 0; k < a.length; k++) res[k + n] += a[k];
      for (let k = 0; k < b.length; k++) res[k] += b[k];
    }
    memo.set(key, res);
    return res;
  };
  void prev;
  const c = counts(n1, n2);
  const total = sum(c);
  let acc = 0;
  for (let k = 0; k <= Math.min(Math.floor(u + 1e-9), maxU); k++) acc += c[k];
  return acc / total;
}

export function mannWhitney(g1: number[], g2: number[]): MannWhitney {
  const n1 = g1.length, n2 = g2.length;
  const N = n1 + n2;
  const { ranks, tieGroups } = rank([...g1, ...g2]);
  const R1 = sum(ranks.slice(0, n1));
  const R2 = sum(ranks.slice(n1));
  const U1 = R1 - (n1 * (n1 + 1)) / 2;
  const U2 = R2 - (n2 * (n2 + 1)) / 2;
  const U = Math.min(U1, U2);
  // W = jumlah rank grup yang U-nya dilaporkan (kelompok dgn n lebih kecil; bila sama, kelompok kedua)
  let W: number;
  if (n1 < n2) W = R1;
  else if (n2 < n1) W = R2;
  else W = U === U2 ? R2 : R1;
  const tieCorr = sum(tieGroups.map((t) => t * t * t - t));
  const sigma = Math.sqrt(((n1 * n2) / (N * (N - 1))) * ((N * N * N - N) / 12 - tieCorr / 12));
  const Z = (U - (n1 * n2) / 2) / sigma;
  const p = Math.min(1, 2 * pnorm(-Math.abs(Z)));
  const exactP = n1 * n2 <= 400 ? Math.min(1, 2 * exactUcdf(U, n1, n2)) : null;
  return {
    n1, n2, meanRank1: R1 / n1, meanRank2: R2 / n2, sumRank1: R1, sumRank2: R2, U, W, Z, p, exactP,
    hasTies: tieGroups.length > 0, r: Math.abs(Z) / Math.sqrt(N),
  };
}

export interface WilcoxonResult {
  nNeg: number;
  nPos: number;
  nTies: number;
  meanRankNeg: number;
  meanRankPos: number;
  sumNeg: number;
  sumPos: number;
  Z: number;
  p: number;
  basedOn: 'positive' | 'negative';
}

/** Wilcoxon signed-rank. Selisih = second - first (seperti SPSS: Variable2 − Variable1). */
export function wilcoxon(first: number[], second: number[]): WilcoxonResult {
  const d = second.map((v, i) => v - first[i]);
  const nz = d.filter((v) => v !== 0);
  const nTies = d.length - nz.length;
  const { ranks, tieGroups } = rank(nz.map(Math.abs));
  let sumPos = 0, sumNeg = 0, nPos = 0, nNeg = 0;
  nz.forEach((v, i) => {
    if (v > 0) { sumPos += ranks[i]; nPos++; } else { sumNeg += ranks[i]; nNeg++; }
  });
  const n = nz.length;
  const mu = (n * (n + 1)) / 4;
  const tie = sum(tieGroups.map((t) => t * t * t - t)) / 48;
  const sigma = Math.sqrt((n * (n + 1) * (2 * n + 1)) / 24 - tie);
  const basedOn = sumPos <= sumNeg ? 'positive' : 'negative';
  const T = Math.min(sumPos, sumNeg);
  const Z = n ? (T - mu) / sigma : NaN;
  return {
    nNeg, nPos, nTies, meanRankNeg: nNeg ? sumNeg / nNeg : 0, meanRankPos: nPos ? sumPos / nPos : 0,
    sumNeg, sumPos, Z, p: Math.min(1, 2 * pnorm(-Math.abs(Z))), basedOn,
  };
}

export interface SignTest { nNeg: number; nPos: number; nTies: number; p: number; Z: number | null; exact: boolean }
export function signTest(first: number[], second: number[]): SignTest {
  const d = second.map((v, i) => v - first[i]);
  const nPos = d.filter((v) => v > 0).length;
  const nNeg = d.filter((v) => v < 0).length;
  const n = nPos + nNeg;
  const k = Math.min(nPos, nNeg);
  if (n <= 25) {
    let p = 0;
    for (let i = 0; i <= k; i++) p += Math.exp(lnC(n, i) - n * Math.LN2);
    return { nNeg, nPos, nTies: d.length - n, p: Math.min(1, 2 * p), Z: null, exact: true };
  }
  const Z = (Math.max(nPos, nNeg) - 0.5 - n / 2) / (0.5 * Math.sqrt(n));
  return { nNeg, nPos, nTies: d.length - n, p: 2 * pnorm(-Math.abs(Z)), Z: -Math.abs(Z), exact: false };
}
function lnC(n: number, k: number) {
  let s = 0;
  for (let i = 1; i <= k; i++) s += Math.log(n - k + i) - Math.log(i);
  return s;
}

export interface KruskalWallis {
  n: number[];
  meanRanks: number[];
  H: number;
  df: number;
  p: number;
  epsilonSq: number;
}
export function kruskalWallis(groups: number[][]): KruskalWallis {
  const all = groups.flat();
  const N = all.length;
  const { ranks, tieGroups } = rank(all);
  let off = 0;
  const meanRanks: number[] = [];
  let h = 0;
  for (const g of groups) {
    const r = ranks.slice(off, off + g.length);
    off += g.length;
    const R = sum(r);
    meanRanks.push(R / g.length);
    h += (R * R) / g.length;
  }
  let H = (12 / (N * (N + 1))) * h - 3 * (N + 1);
  const C = 1 - sum(tieGroups.map((t) => t ** 3 - t)) / (N ** 3 - N);
  H /= C;
  const df = groups.length - 1;
  return { n: groups.map((g) => g.length), meanRanks, H, df, p: pchisqUpper(H, df), epsilonSq: H / (N - 1) };
}

export interface Friedman { meanRanks: number[]; chi2: number; df: number; p: number; n: number }
export function friedman(cols: number[][]): Friedman {
  const k = cols.length;
  const n = cols[0].length;
  const R = new Array(k).fill(0);
  let tieSum = 0;
  for (let i = 0; i < n; i++) {
    const row = cols.map((c) => c[i]);
    const { ranks, tieGroups } = rank(row);
    ranks.forEach((r, j) => (R[j] += r));
    tieSum += sum(tieGroups.map((t) => t ** 3 - t));
  }
  const num = (12 / (n * k * (k + 1))) * sum(R.map((r) => r * r)) - 3 * n * (k + 1);
  const chi2 = num / (1 - tieSum / (n * k * (k * k - 1)));
  return { meanRanks: R.map((r) => r / n), chi2, df: k - 1, p: pchisqUpper(chi2, k - 1), n };
}

/** Chi-square goodness-of-fit (Nonparametric → Legacy → Chi-square). */
export function chiSquareGOF(observed: number[], expectedProp?: number[]) {
  const N = sum(observed);
  const k = observed.length;
  const props = expectedProp ? expectedProp.map((p) => p / sum(expectedProp)) : new Array(k).fill(1 / k);
  const expected = props.map((p) => p * N);
  const chi2 = sum(observed.map((o, i) => (o - expected[i]) ** 2 / expected[i]));
  return { expected, residual: observed.map((o, i) => o - expected[i]), chi2, df: k - 1, p: pchisqUpper(chi2, k - 1) };
}
