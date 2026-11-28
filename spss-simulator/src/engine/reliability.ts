import { mean, variance, sum } from './descriptives';
import { pearson } from './correlation';

export interface ReliabilityResult {
  n: number;
  k: number;
  alpha: number;
  stdAlpha: number;
  items: { name: string; mean: number; sd: number; n: number }[];
  itemTotal: { name: string; scaleMeanIfDeleted: number; scaleVarIfDeleted: number; correctedR: number; alphaIfDeleted: number }[];
  scale: { mean: number; variance: number; sd: number; k: number };
  interItem: number[][];
  meanInterItem: number;
}

export function cronbachAlpha(items: number[][]): number {
  const k = items.length;
  const totals = items[0].map((_, i) => sum(items.map((it) => it[i])));
  const sumVar = sum(items.map((it) => variance(it)));
  return (k / (k - 1)) * (1 - sumVar / variance(totals));
}

/** items: array kolom (sudah listwise). */
export function reliability(items: number[][], names: string[]): ReliabilityResult {
  const k = items.length;
  const n = items[0].length;
  const totals = items[0].map((_, i) => sum(items.map((it) => it[i])));
  const alpha = cronbachAlpha(items);
  const R = items.map((a) => items.map((b) => pearson(a, b).r));
  let rs = 0, cnt = 0;
  for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) { rs += R[i][j]; cnt++; }
  const rbar = rs / cnt;
  const stdAlpha = (k * rbar) / (1 + (k - 1) * rbar);
  const itemTotal = items.map((it, j) => {
    const rest = totals.map((t, i) => t - it[i]);
    const others = items.filter((_, c) => c !== j);
    return {
      name: names[j],
      scaleMeanIfDeleted: mean(rest),
      scaleVarIfDeleted: variance(rest),
      correctedR: pearson(it, rest).r,
      alphaIfDeleted: others.length >= 2 ? cronbachAlpha(others) : NaN,
    };
  });
  const v = variance(totals);
  return {
    n, k, alpha, stdAlpha,
    items: items.map((it, j) => ({ name: names[j], mean: mean(it), sd: Math.sqrt(variance(it)), n })),
    itemTotal,
    scale: { mean: mean(totals), variance: v, sd: Math.sqrt(v), k },
    interItem: R,
    meanInterItem: rbar,
  };
}
