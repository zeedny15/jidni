// Transformasi tambahan ala SPSS: Count Values within Cases, Rank Cases, Visual Binning,
// Replace Missing Values, Transpose, Aggregate.
import { Cell, Dataset, Row, Variable, isMissing, makeVariable } from './types';
import { OldValue, applyRules, insertVariable, varById, validateVarName } from './transform';
import { pnorm, qnorm } from '../engine/distributions';

const uniqueName = (ds: Dataset, base: string) => {
  let n = base, k = 1;
  while (ds.variables.some((v) => v.name.toLowerCase() === n.toLowerCase())) n = `${base}_${k++}`;
  return n;
};
const numOf = (v: Variable, c: Cell) => (typeof c === 'number' && !isMissing(v, c) ? c : null);

function addColumn(ds: Dataset, name: string, label: string, vals: Cell[], partial: Partial<Variable> = {}): Dataset {
  const err = validateVarName(name, ds);
  if (err) throw new Error(err);
  const nv = makeVariable(name, { label, ...partial });
  const d = insertVariable(ds, ds.variables.length, nv);
  return { ...d, rows: d.rows.map((r, i) => ({ ...r, [nv.id]: vals[i] ?? null })) };
}

// ------------------------------------------------------------------ Count
export function countValues(ds: Dataset, target: string, label: string, varIds: string[], values: OldValue[]): Dataset {
  const vars = varIds.map((id) => varById(ds, id)!);
  const rules = values.map((o) => ({ old: o, new: { kind: 'value' as const, value: 1 } }));
  const counts = ds.rows.map((r) => vars.reduce((s, v) => s + (applyRules(v, r[v.id], rules).hit ? 1 : 0), 0));
  return addColumn(ds, target, label, counts, { decimals: 0 });
}

// ------------------------------------------------------------------ Rank
export type RankFn = 'rank' | 'percent' | 'rfraction' | 'ntiles' | 'normal' | 'savage' | 'n';
export interface RankOpts { order: 'asc' | 'desc'; ties: 'mean' | 'low' | 'high' | 'condense'; fns: RankFn[]; ntiles?: number; byIds?: string[] }

export function rankCases(ds: Dataset, varIds: string[], o: RankOpts): { ds: Dataset; created: string[] } {
  let d = ds;
  const created: string[] = [];
  for (const id of varIds) {
    const v = varById(ds, id)!;
    const byVars = (o.byIds ?? []).map((b) => varById(ds, b)!);
    const groups = new Map<string, number[]>();
    ds.rows.forEach((r, i) => {
      if (numOf(v, r[v.id]) === null) return;
      if (byVars.some((b) => isMissing(b, r[b.id]))) return;
      const k = byVars.map((b) => String(r[b.id])).join('|');
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k)!.push(i);
    });
    const rank: (number | null)[] = ds.rows.map(() => null);
    const W: number[] = ds.rows.map(() => 0);
    for (const idx of groups.values()) {
      const sorted = [...idx].sort((a, b) => ((ds.rows[a][v.id] as number) - (ds.rows[b][v.id] as number)) * (o.order === 'asc' ? 1 : -1));
      let i = 0, dense = 0;
      while (i < sorted.length) {
        let j = i;
        while (j + 1 < sorted.length && ds.rows[sorted[j + 1]][v.id] === ds.rows[sorted[i]][v.id]) j++;
        dense++;
        const val = o.ties === 'mean' ? (i + j + 2) / 2 : o.ties === 'low' ? i + 1 : o.ties === 'high' ? j + 1 : dense;
        for (let k = i; k <= j; k++) { rank[sorted[k]] = val; W[sorted[k]] = sorted.length; }
        i = j + 1;
      }
    }
    const prefixMap: Record<RankFn, [string, string]> = { rank: ['R', 'Rank of'], percent: ['P', 'Fractional Rank Percent of'], rfraction: ['RFR', 'Fractional Rank of'], ntiles: ['N', `Percentile Group of`], normal: ['N', 'Normal Score of'], savage: ['S', 'Savage Score of'], n: ['N', 'Sum of Case Weights of'] };
    for (const fn of o.fns) {
      const [pre, lab] = prefixMap[fn];
      const vals = rank.map((r, i) => {
        if (r === null) return null;
        const w = W[i];
        switch (fn) {
          case 'rank': return r;
          case 'percent': return (100 * r) / w;
          case 'rfraction': return r / w;
          case 'ntiles': { const k = o.ntiles ?? 4; return Math.floor((r * k) / (w + 1)) + 1; }
          case 'normal': return qnorm((r - 3 / 8) / (w + 1 / 4)); // Blom
          case 'savage': { let s = 0; for (let j = w - Math.round(r) + 1; j <= w; j++) s += 1 / j; return s - 1; }
          case 'n': return w;
        }
      });
      const name = uniqueName(d, `${pre}${v.name}`.slice(0, 60));
      d = addColumn(d, name, `${lab} ${v.name}${o.byIds?.length ? ` by ${byVars.map((b) => b.name).join(' ')}` : ''}`, vals, { decimals: fn === 'rank' || fn === 'ntiles' || fn === 'n' ? (o.ties === 'mean' && fn === 'rank' ? 1 : 0) : 3, measure: fn === 'ntiles' ? 'ordinal' : 'scale' });
      created.push(name);
    }
  }
  void pnorm;
  return { ds: d, created };
}

// ------------------------------------------------------------------ Visual Binning
export function binCutpoints(values: number[], method: 'equalWidth' | 'percentiles' | 'meanSd', n: number, opts: { first?: number; width?: number; sds?: number[] } = {}): number[] {
  const s = [...values].sort((a, b) => a - b);
  if (!s.length) return [];
  if (method === 'equalWidth') {
    const first = opts.first ?? s[0] + (s[s.length - 1] - s[0]) / n;
    const width = opts.width ?? (s[s.length - 1] - s[0]) / n;
    return Array.from({ length: n - 1 }, (_, i) => first + i * width);
  }
  if (method === 'percentiles') {
    // seperti SPSS: batas = persentil empiris (definisi HAVERAGE) pada k/n
    return Array.from({ length: n - 1 }, (_, i) => {
      const p = (i + 1) / n;
      const pos = p * (s.length + 1);
      const lo = Math.floor(pos);
      if (lo < 1) return s[0];
      if (lo >= s.length) return s[s.length - 1];
      return s[lo - 1] + (pos - lo) * (s[lo] - s[lo - 1]);
    });
  }
  const m = s.reduce((a, b) => a + b, 0) / s.length;
  const sd = Math.sqrt(s.reduce((a, b) => a + (b - m) ** 2, 0) / (s.length - 1));
  const ks = opts.sds ?? [1];
  return [...ks.map((k) => m - k * sd).reverse(), m, ...ks.map((k) => m + k * sd)];
}

/** Buat variabel ordinal dari titik potong. upperIncluded = batas atas termasuk (<=), default SPSS. */
export function visualBin(ds: Dataset, varId: string, newName: string, cuts: number[], labels: string[] | null, upperIncluded = true): Dataset {
  const v = varById(ds, varId)!;
  const cs = [...cuts].sort((a, b) => a - b);
  const vals = ds.rows.map((r) => {
    const x = numOf(v, r[v.id]);
    if (x === null) return null;
    const k = cs.findIndex((c) => (upperIncluded ? x <= c : x < c));
    return (k < 0 ? cs.length : k) + 1;
  });
  const fmt = (x: number) => String(Number(x.toFixed(4)));
  const auto = Array.from({ length: cs.length + 1 }, (_, i) => (i === 0 ? `${upperIncluded ? '<=' : '<'} ${fmt(cs[0])}` : i === cs.length ? `${fmt(cs[i - 1])}${upperIncluded ? '+' : '+'}` : `${fmt(cs[i - 1] + (upperIncluded ? 0 : 0))} - ${fmt(cs[i])}`));
  return addColumn(ds, newName, `${v.label || v.name} (Binned)`, vals, { decimals: 0, measure: 'ordinal', values: auto.map((l, i) => ({ value: i + 1, label: labels?.[i] || l })) });
}

// ------------------------------------------------------------------ Replace Missing Values
export type ReplaceMethod = 'smean' | 'mean' | 'median' | 'linear' | 'trend';
export function replaceMissing(ds: Dataset, varId: string, newName: string, method: ReplaceMethod, span = 2): Dataset {
  const v = varById(ds, varId)!;
  const xs = ds.rows.map((r) => numOf(v, r[v.id]));
  const valid = xs.map((x, i) => [i, x] as const).filter((p): p is readonly [number, number] => p[1] !== null);
  const out = xs.map((x, i) => {
    if (x !== null) return x;
    if (method === 'smean') return valid.reduce((a, p) => a + p[1], 0) / valid.length;
    if (method === 'trend') {
      const n = valid.length, mx = valid.reduce((a, p) => a + p[0] + 1, 0) / n, my = valid.reduce((a, p) => a + p[1], 0) / n;
      const b = valid.reduce((a, p) => a + (p[0] + 1 - mx) * (p[1] - my), 0) / valid.reduce((a, p) => a + (p[0] + 1 - mx) ** 2, 0);
      return my + b * (i + 1 - mx);
    }
    const before: number[] = [], after: number[] = [];
    for (let j = i - 1; j >= 0 && before.length < (method === 'linear' ? 1 : span); j--) if (xs[j] !== null) before.push(xs[j]!);
    for (let j = i + 1; j < xs.length && after.length < (method === 'linear' ? 1 : span); j++) if (xs[j] !== null) after.push(xs[j]!);
    if (method === 'linear') {
      if (!before.length || !after.length) return null;
      let jb = i - 1; while (xs[jb] === null) jb--;
      let ja = i + 1; while (xs[ja] === null) ja++;
      return before[0] + ((after[0] - before[0]) * (i - jb)) / (ja - jb);
    }
    if (before.length < span || after.length < span) return null;
    const nb = [...before, ...after];
    if (method === 'mean') return nb.reduce((a, b) => a + b, 0) / nb.length;
    const s = nb.sort((a, b) => a - b); const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  });
  const lab = { smean: 'SMEAN', mean: `MEAN(${span})`, median: `MEDIAN(${span})`, linear: 'LINT', trend: 'TREND' }[method];
  return addColumn(ds, newName, `${lab}(${v.name})`, out, { decimals: v.decimals });
}

// ------------------------------------------------------------------ Transpose
export function transpose(ds: Dataset, varIds: string[], nameVarId: string | null): Dataset {
  const vars = varIds.map((id) => varById(ds, id)!);
  const nv = nameVarId ? varById(ds, nameVarId) : null;
  const used = new Set<string>();
  const colNames = ds.rows.map((r, i) => {
    let n = nv ? String(r[nv.id] ?? '').replace(/[^A-Za-z0-9_]/g, '_') : '';
    if (!n || !/^[A-Za-z]/.test(n)) n = `var${String(i + 1).padStart(3, '0')}`;
    let b = n, k = 1;
    while (used.has(b.toLowerCase())) b = `${n}_${k++}`;
    used.add(b.toLowerCase());
    return b;
  });
  const caseLbl = makeVariable('CASE_LBL', { type: 'string', width: 16, align: 'left', measure: 'nominal' });
  const newVars = colNames.map((n) => makeVariable(n, { decimals: 2 }));
  const rows: Row[] = vars.map((v) => {
    const o: Row = { [caseLbl.id]: v.name };
    ds.rows.forEach((r, i) => { const c = r[v.id]; o[newVars[i].id] = typeof c === 'number' && !isMissing(v, c) ? c : null; });
    return o;
  });
  return { ...ds, name: `${ds.name} (transposed)`, variables: [caseLbl, ...newVars], rows, weightVar: null, filterVar: null, splitVars: [], splitMode: null };
}

// ------------------------------------------------------------------ Aggregate
export type AggFn = 'mean' | 'median' | 'sum' | 'sd' | 'min' | 'max' | 'n' | 'nu' | 'first' | 'last' | 'pgt' | 'plt';
export interface AggSpec { name: string; fn: AggFn; src?: string; arg?: number; label?: string }

export function aggregate(ds: Dataset, breakIds: string[], aggs: AggSpec[], mode: 'add' | 'new', countName?: string): Dataset {
  const bvars = breakIds.map((id) => varById(ds, id)!);
  const key = (r: Row) => bvars.map((b) => String(r[b.id])).join('\u0001');
  const groups = new Map<string, number[]>();
  ds.rows.forEach((r, i) => { const k = key(r); if (!groups.has(k)) groups.set(k, []); groups.get(k)!.push(i); });
  const calc = (a: AggSpec, idx: number[]): Cell => {
    if (a.fn === 'n') return idx.length;
    const v = varById(ds, a.src!)!;
    const xs = idx.map((i) => numOf(v, ds.rows[i][v.id])).filter((x): x is number => x !== null);
    switch (a.fn) {
      case 'nu': return xs.length;
      case 'mean': return xs.length ? xs.reduce((p, q) => p + q, 0) / xs.length : null;
      case 'sum': return xs.length ? xs.reduce((p, q) => p + q, 0) : null;
      case 'median': { if (!xs.length) return null; const s = [...xs].sort((p, q) => p - q); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
      case 'sd': { if (xs.length < 2) return null; const m = xs.reduce((p, q) => p + q, 0) / xs.length; return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1)); }
      case 'min': return xs.length ? Math.min(...xs) : null;
      case 'max': return xs.length ? Math.max(...xs) : null;
      case 'first': return ds.rows[idx[0]][v.id] ?? null;
      case 'last': return ds.rows[idx[idx.length - 1]][v.id] ?? null;
      case 'pgt': return xs.length ? (100 * xs.filter((x) => x > (a.arg ?? 0)).length) / xs.length : null;
      case 'plt': return xs.length ? (100 * xs.filter((x) => x < (a.arg ?? 0)).length) / xs.length : null;
    }
  };
  const all = countName ? [...aggs, { name: countName, fn: 'n' as const, label: 'Number of cases' }] : aggs;
  if (mode === 'add') {
    let d = ds;
    for (const a of all) {
      const perGroup = new Map([...groups.entries()].map(([k, idx]) => [k, calc(a, idx)]));
      d = addColumn(d, a.name, a.label ?? `${a.fn.toUpperCase()}(${a.src ? varById(ds, a.src)!.name : ''})`, ds.rows.map((r) => perGroup.get(key(r)) ?? null), { decimals: a.fn === 'n' || a.fn === 'nu' ? 0 : 2 });
    }
    return d;
  }
  const outVars = [...bvars.map((b) => ({ ...b })), ...all.map((a) => makeVariable(a.name, { label: a.label ?? `${a.fn.toUpperCase()}(${a.src ? varById(ds, a.src)!.name : ''})`, decimals: a.fn === 'n' || a.fn === 'nu' ? 0 : 2 }))];
  const sortedKeys = [...groups.keys()].sort((a, b) => {
    const A = groups.get(a)![0], B = groups.get(b)![0];
    for (const bv of bvars) { const x = ds.rows[A][bv.id], y = ds.rows[B][bv.id]; if (x !== y) return typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y)); }
    return 0;
  });
  const rows = sortedKeys.map((k) => {
    const idx = groups.get(k)!;
    const o: Row = {};
    bvars.forEach((b, j) => (o[outVars[j].id] = ds.rows[idx[0]][b.id]));
    all.forEach((a, j) => (o[outVars[bvars.length + j].id] = calc(a, idx)));
    return o;
  });
  return { ...ds, name: `${ds.name} (aggregated)`, variables: outVars as Variable[], rows, weightVar: null, filterVar: null, splitVars: [], splitMode: null };
}
