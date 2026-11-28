import { qt } from './distributions';

export type Num = number | null | undefined;

export function valid(xs: Num[]): number[] {
  const out: number[] = [];
  for (const x of xs) if (typeof x === 'number' && Number.isFinite(x)) out.push(x);
  return out;
}

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const mean = (xs: number[]) => (xs.length ? sum(xs) / xs.length : NaN);

export function variance(xs: number[]): number {
  const n = xs.length;
  if (n < 2) return NaN;
  const m = mean(xs);
  let s = 0;
  for (const x of xs) s += (x - m) * (x - m);
  return s / (n - 1);
}
export const sd = (xs: number[]) => Math.sqrt(variance(xs));
export const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b);

/** Persentil metode HAVERAGE (default SPSS). p dalam 0..1. */
export function percentile(xs: number[], p: number): number {
  const s = sorted(xs);
  const n = s.length;
  if (!n) return NaN;
  const w = (n + 1) * p;
  const k = Math.floor(w);
  const f = w - k;
  if (k < 1) return s[0];
  if (k >= n) return s[n - 1];
  return (1 - f) * s[k - 1] + f * s[k];
}

export function median(xs: number[]): number {
  const s = sorted(xs);
  const n = s.length;
  if (!n) return NaN;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
}

/** Semua modus (nilai dengan frekuensi tertinggi), terurut naik. */
export function modes(xs: number[]): number[] {
  const m = new Map<number, number>();
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1);
  let best = 0;
  for (const c of m.values()) best = Math.max(best, c);
  return [...m.entries()].filter(([, c]) => c === best).map(([v]) => v).sort((a, b) => a - b);
}

/** Tukey's hinges (dipakai boxplot SPSS). */
export function tukeyHinges(xs: number[]): [number, number, number] {
  const s = sorted(xs);
  const n = s.length;
  const med = median(s);
  const d = Math.floor((n + 1) / 2);
  const lower = s.slice(0, d);
  const upper = s.slice(n - d);
  return [median(lower), med, median(upper)];
}

export function skewness(xs: number[]): { value: number; se: number } {
  const n = xs.length;
  if (n < 3) return { value: NaN, se: NaN };
  const m = mean(xs);
  const s = sd(xs);
  let acc = 0;
  for (const x of xs) acc += Math.pow((x - m) / s, 3);
  const value = (n / ((n - 1) * (n - 2))) * acc;
  const se = Math.sqrt((6 * n * (n - 1)) / ((n - 2) * (n + 1) * (n + 3)));
  return { value, se };
}

export function kurtosis(xs: number[]): { value: number; se: number } {
  const n = xs.length;
  if (n < 4) return { value: NaN, se: NaN };
  const m = mean(xs);
  const s = sd(xs);
  let acc = 0;
  for (const x of xs) acc += Math.pow((x - m) / s, 4);
  const value = ((n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3))) * acc - (3 * (n - 1) * (n - 1)) / ((n - 2) * (n - 3));
  const seSk = Math.sqrt((6 * n * (n - 1)) / ((n - 2) * (n + 1) * (n + 3)));
  const se = 2 * seSk * Math.sqrt((n * n - 1) / ((n - 3) * (n + 5)));
  return { value, se };
}

/** 5% trimmed mean seperti SPSS Explore. */
export function trimmedMean(xs: number[], prop = 0.05): number {
  const s = sorted(xs);
  const n = s.length;
  if (!n) return NaN;
  const g = prop * n;
  const r = Math.floor(g);
  const frac = g - r;
  if (n - 2 * r <= 0) return median(s);
  let tot = 0;
  for (let i = r + 1; i < n - r - 1; i++) tot += s[i];
  if (n - 2 * r === 1) return s[r];
  tot += (1 - frac) * (s[r] + s[n - r - 1]);
  return tot / (n * (1 - 2 * prop));
}

export interface Describe {
  n: number;
  mean: number;
  sd: number;
  variance: number;
  se: number;
  min: number;
  max: number;
  range: number;
  sum: number;
  median: number;
  modes: number[];
  q1: number;
  q3: number;
  iqr: number;
  skew: { value: number; se: number };
  kurt: { value: number; se: number };
  trimmed: number;
  ciLow: number;
  ciHigh: number;
}

export function describe(raw: Num[], ci = 0.95): Describe {
  const xs = valid(raw);
  const n = xs.length;
  const m = mean(xs);
  const v = variance(xs);
  const s = Math.sqrt(v);
  const se = s / Math.sqrt(n);
  const tcrit = n > 1 ? qt(1 - (1 - ci) / 2, n - 1) : NaN;
  const q1 = percentile(xs, 0.25);
  const q3 = percentile(xs, 0.75);
  const mn = n ? Math.min(...xs) : NaN;
  const mx = n ? Math.max(...xs) : NaN;
  return {
    n,
    mean: m,
    sd: s,
    variance: v,
    se,
    min: mn,
    max: mx,
    range: mx - mn,
    sum: sum(xs),
    median: median(xs),
    modes: modes(xs),
    q1,
    q3,
    iqr: q3 - q1,
    skew: skewness(xs),
    kurt: kurtosis(xs),
    trimmed: trimmedMean(xs),
    ciLow: m - tcrit * se,
    ciHigh: m + tcrit * se,
  };
}

/** Ranking dengan rata-rata untuk nilai kembar. Mengembalikan rank & info ties. */
export function rank(xs: number[]): { ranks: number[]; tieGroups: number[] } {
  const idx = xs.map((v, i) => [v, i] as [number, number]).sort((a, b) => a[0] - b[0]);
  const ranks = new Array(xs.length).fill(0);
  const tieGroups: number[] = [];
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const r = (i + j + 2) / 2;
    for (let k = i; k <= j; k++) ranks[idx[k][1]] = r;
    if (j > i) tieGroups.push(j - i + 1);
    i = j + 1;
  }
  return { ranks, tieGroups };
}

export function frequencyTable(values: (number | string | null)[]) {
  const counts = new Map<number | string, number>();
  let missing = 0;
  for (const v of values) {
    if (v === null || v === undefined || v === '' || (typeof v === 'number' && !Number.isFinite(v))) missing++;
    else counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  const keys = [...counts.keys()].sort((a, b) =>
    typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b)),
  );
  return { keys, counts, missing, total: values.length };
}
