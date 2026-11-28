// Uji beda rerata: t-test, Levene, One-Way ANOVA + post hoc.
import { pfUpper, pt2, qt, ptukey, qtukey, qf } from './distributions';
import { mean, variance, sd, sum, median } from './descriptives';

export interface GroupStat {
  n: number;
  mean: number;
  sd: number;
  se: number;
}
export function groupStat(xs: number[]): GroupStat {
  const n = xs.length;
  const s = sd(xs);
  return { n, mean: mean(xs), sd: s, se: s / Math.sqrt(n) };
}

export interface LeveneResult {
  F: number;
  df1: number;
  df2: number;
  p: number;
}
/** Levene berbasis mean (default SPSS untuk T-Test & ANOVA). center='median' utk Brown-Forsythe. */
export function levene(groups: number[][], center: 'mean' | 'median' = 'mean'): LeveneResult {
  const z = groups.map((g) => {
    const c = center === 'mean' ? mean(g) : median(g);
    return g.map((x) => Math.abs(x - c));
  });
  const a = oneWayCore(z);
  return { F: a.F, df1: a.dfB, df2: a.dfW, p: a.p };
}

export interface IndependentT {
  levene: LeveneResult;
  groups: [GroupStat, GroupStat];
  equal: TRow;
  unequal: TRow;
}
export interface TRow {
  t: number;
  df: number;
  p: number;
  pOne: number;
  meanDiff: number;
  seDiff: number;
  ciLow: number;
  ciHigh: number;
}

export function independentT(g1: number[], g2: number[], ci = 0.95): IndependentT {
  const s1 = groupStat(g1);
  const s2 = groupStat(g2);
  const n1 = s1.n, n2 = s2.n;
  const v1 = variance(g1), v2 = variance(g2);
  const md = s1.mean - s2.mean;
  const sp2 = ((n1 - 1) * v1 + (n2 - 1) * v2) / (n1 + n2 - 2);
  const seEq = Math.sqrt(sp2 * (1 / n1 + 1 / n2));
  const dfEq = n1 + n2 - 2;
  const tEq = md / seEq;
  const seUn = Math.sqrt(v1 / n1 + v2 / n2);
  const dfUn = Math.pow(v1 / n1 + v2 / n2, 2) / (Math.pow(v1 / n1, 2) / (n1 - 1) + Math.pow(v2 / n2, 2) / (n2 - 1));
  const tUn = md / seUn;
  const mk = (t: number, df: number, se: number): TRow => {
    const tc = qt(1 - (1 - ci) / 2, df);
    const p = pt2(t, df);
    return { t, df, p, pOne: p / 2, meanDiff: md, seDiff: se, ciLow: md - tc * se, ciHigh: md + tc * se };
  };
  return { levene: levene([g1, g2]), groups: [s1, s2], equal: mk(tEq, dfEq, seEq), unequal: mk(tUn, dfUn, seUn) };
}

export interface PairedT {
  stats: [GroupStat, GroupStat];
  n: number;
  r: number;
  rP: number;
  meanDiff: number;
  sdDiff: number;
  seDiff: number;
  ciLow: number;
  ciHigh: number;
  t: number;
  df: number;
  p: number;
  cohenD: number;
}
export function pairedT(x: number[], y: number[], ci = 0.95): PairedT {
  const d = x.map((v, i) => v - y[i]);
  const n = d.length;
  const md = mean(d);
  const sdd = sd(d);
  const se = sdd / Math.sqrt(n);
  const t = md / se;
  const df = n - 1;
  const tc = qt(1 - (1 - ci) / 2, df);
  const r = pearsonR(x, y);
  const rt = (r * Math.sqrt(n - 2)) / Math.sqrt(1 - r * r);
  return {
    stats: [groupStat(x), groupStat(y)],
    n,
    r,
    rP: pt2(rt, n - 2),
    meanDiff: md,
    sdDiff: sdd,
    seDiff: se,
    ciLow: md - tc * se,
    ciHigh: md + tc * se,
    t,
    df,
    p: pt2(t, df),
    cohenD: md / sdd,
  };
}

export function oneSampleT(x: number[], mu: number, ci = 0.95) {
  const s = groupStat(x);
  const md = s.mean - mu;
  const t = md / s.se;
  const df = s.n - 1;
  const tc = qt(1 - (1 - ci) / 2, df);
  return { stat: s, t, df, p: pt2(t, df), meanDiff: md, ciLow: md - tc * s.se, ciHigh: md + tc * s.se };
}

function pearsonR(x: number[], y: number[]): number {
  const mx = mean(x), my = mean(y);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < x.length; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  return sxy / Math.sqrt(sxx * syy);
}

function oneWayCore(groups: number[][]) {
  const all = groups.flat();
  const N = all.length;
  const k = groups.length;
  const gm = mean(all);
  let ssb = 0, ssw = 0;
  for (const g of groups) {
    const m = mean(g);
    ssb += g.length * (m - gm) ** 2;
    for (const x of g) ssw += (x - m) ** 2;
  }
  const dfB = k - 1;
  const dfW = N - k;
  const msb = ssb / dfB;
  const msw = ssw / dfW;
  const F = msb / msw;
  return { ssb, ssw, sst: ssb + ssw, dfB, dfW, dfT: N - 1, msb, msw, F, p: pfUpper(F, dfB, dfW) };
}

export interface PostHocRow {
  i: number;
  j: number;
  diff: number;
  se: number;
  p: number;
  ciLow: number;
  ciHigh: number;
}
export type PostHocMethod = 'tukey' | 'bonferroni' | 'lsd' | 'scheffe' | 'gameshowell';

export interface OneWayAnova {
  descriptives: (GroupStat & { min: number; max: number; ciLow: number; ciHigh: number })[];
  total: GroupStat & { min: number; max: number; ciLow: number; ciHigh: number };
  levene: LeveneResult;
  anova: ReturnType<typeof oneWayCore>;
  welch: { F: number; df1: number; df2: number; p: number };
  etaSq: number;
  postHoc: Partial<Record<PostHocMethod, PostHocRow[]>>;
}

function descStat(g: number[], ci: number) {
  const s = groupStat(g);
  const tc = qt(1 - (1 - ci) / 2, s.n - 1);
  return { ...s, min: Math.min(...g), max: Math.max(...g), ciLow: s.mean - tc * s.se, ciHigh: s.mean + tc * s.se };
}

export function oneWayAnova(groups: number[][], methods: PostHocMethod[] = [], alpha = 0.05, ci = 0.95): OneWayAnova {
  const a = oneWayCore(groups);
  const k = groups.length;
  const stats = groups.map((g) => groupStat(g));
  // Welch ANOVA
  const w = stats.map((s) => s.n / (s.sd * s.sd));
  const sw = sum(w);
  const mw = sum(stats.map((s, i) => w[i] * s.mean)) / sw;
  const A = sum(stats.map((s, i) => w[i] * (s.mean - mw) ** 2)) / (k - 1);
  const lam = sum(stats.map((s, i) => (1 - w[i] / sw) ** 2 / (s.n - 1)));
  const B = 1 + ((2 * (k - 2)) / (k * k - 1)) * lam;
  const welchF = A / B;
  const welchDf2 = (k * k - 1) / (3 * lam);
  const postHoc: OneWayAnova['postHoc'] = {};
  const nPairs = (k * (k - 1)) / 2;
  for (const m of methods) {
    const rows: PostHocRow[] = [];
    for (let i = 0; i < k; i++)
      for (let j = 0; j < k; j++) {
        if (i === j) continue;
        const si = stats[i], sj = stats[j];
        const diff = si.mean - sj.mean;
        if (m === 'gameshowell') {
          const vi = si.sd ** 2 / si.n, vj = sj.sd ** 2 / sj.n;
          const se = Math.sqrt(vi + vj);
          const df = (vi + vj) ** 2 / (vi ** 2 / (si.n - 1) + vj ** 2 / (sj.n - 1));
          const q = Math.abs(diff) / (se / Math.SQRT2);
          const p = 1 - ptukey(q, k, df);
          const qc = qtukey(ci, k, df) / Math.SQRT2;
          rows.push({ i, j, diff, se, p: Math.max(0, p), ciLow: diff - qc * se, ciHigh: diff + qc * se });
          continue;
        }
        const se = Math.sqrt(a.msw * (1 / si.n + 1 / sj.n));
        const t = diff / se;
        let p: number, crit: number;
        if (m === 'tukey') {
          p = 1 - ptukey(Math.abs(t) * Math.SQRT2, k, a.dfW);
          crit = qtukey(ci, k, a.dfW) / Math.SQRT2;
        } else if (m === 'bonferroni') {
          p = Math.min(1, pt2(t, a.dfW) * nPairs);
          crit = qt(1 - (1 - ci) / 2 / nPairs, a.dfW);
        } else if (m === 'scheffe') {
          const F = (t * t) / (k - 1);
          p = pfUpper(F, k - 1, a.dfW);
          crit = Math.sqrt((k - 1) * qf(ci, k - 1, a.dfW));
        } else {
          p = pt2(t, a.dfW);
          crit = qt(1 - (1 - ci) / 2, a.dfW);
        }
        rows.push({ i, j, diff, se, p: Math.max(0, p), ciLow: diff - crit * se, ciHigh: diff + crit * se });
      }
    postHoc[m] = rows;
  }
  void alpha;
  return {
    descriptives: groups.map((g) => descStat(g, ci)),
    total: descStat(groups.flat(), ci),
    levene: levene(groups),
    anova: a,
    welch: { F: welchF, df1: k - 1, df2: welchDf2, p: pfUpper(welchF, k - 1, welchDf2) },
    etaSq: a.ssb / a.sst,
    postHoc,
  };
}
