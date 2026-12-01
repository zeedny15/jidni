// Menyiapkan data untuk analisis: filter (Select Cases), bobot (Weight Cases), split file, missing values.
import { Cell, Dataset, Row, Variable, isMissing, valueLabel } from '../data/types';
import { FormatSettings, fmtNum } from './output';

export interface Ctx {
  ds: Dataset;
  f: FormatSettings;
  /** baris yang sudah difilter & direplikasi sesuai bobot */
  rows: Row[];
  weighted: boolean;
  splitLabel?: string;
  warnings: string[];
}

let VAR_DISPLAY: 'labels' | 'names' | 'both' = 'labels';
export const setVarDisplay = (m: 'labels' | 'names' | 'both' | undefined) => { VAR_DISPLAY = m ?? 'labels'; };
export const vlabel = (v: Variable) => (VAR_DISPLAY === 'names' || !v.label ? v.name : VAR_DISPLAY === 'both' ? `${v.label} [${v.name}]` : v.label);
export function catLabel(v: Variable, c: Cell, f: FormatSettings): string {
  const l = valueLabel(v, c);
  if (l) return l;
  if (typeof c === 'number') return fmtNum(c, v.decimals, f);
  return String(c ?? '');
}

export function getVar(ctx: Ctx, id: string): Variable {
  const v = ctx.ds.variables.find((x) => x.id === id);
  if (!v) throw new Error('Variabel tidak ditemukan (mungkin sudah dihapus).');
  return v;
}

/** Nilai numerik valid (null bila missing). */
export const numVal = (v: Variable, c: Cell): number | null => (isMissing(v, c) || typeof c !== 'number' ? null : c);

function baseRows(ds: Dataset, warnings: string[]): { rows: Row[]; weighted: boolean } {
  let rows = ds.rows;
  if (ds.filterVar) {
    const fv = ds.variables.find((v) => v.id === ds.filterVar);
    if (fv) rows = rows.filter((r) => typeof r[fv.id] === 'number' && r[fv.id] !== 0);
  }
  if (ds.weightVar) {
    const wv = ds.variables.find((v) => v.id === ds.weightVar);
    if (wv) {
      const out: Row[] = [];
      let frac = false;
      for (const r of rows) {
        const w = r[wv.id];
        if (typeof w !== 'number' || !(w > 0)) continue;
        const k = Math.round(w);
        if (k !== w) frac = true;
        for (let i = 0; i < k; i++) out.push(r);
      }
      if (frac) warnings.push('Beberapa nilai bobot bukan bilangan bulat dan dibulatkan (frequency weights).');
      return { rows: out, weighted: true };
    }
  }
  return { rows, weighted: false };
}

/** Membuat konteks per split-group (atau satu konteks bila Split File tidak aktif). */
export function makeContexts(ds: Dataset, f: FormatSettings): Ctx[] {
  const warnings: string[] = [];
  const { rows, weighted } = baseRows(ds, warnings);
  if (!ds.splitVars.length || !ds.splitMode) return [{ ds, f, rows, weighted, warnings }];
  const svars = ds.splitVars.map((id) => ds.variables.find((v) => v.id === id)).filter(Boolean) as Variable[];
  const groups = new Map<string, { label: string; rows: Row[]; key: (number | string)[] }>();
  for (const r of rows) {
    const key = svars.map((v) => r[v.id]);
    if (key.some((k, i) => isMissing(svars[i], k))) continue;
    const ks = key.map(String).join('|');
    if (!groups.has(ks)) groups.set(ks, { label: svars.map((v, i) => `${v.name} = ${catLabel(v, key[i], f)}`).join(', '), rows: [], key: key as (number | string)[] });
    groups.get(ks)!.rows.push(r);
  }
  const sortedGroups = [...groups.values()].sort((a, b) => {
    for (let i = 0; i < a.key.length; i++) {
      const x = a.key[i], y = b.key[i];
      if (x !== y) return typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
    }
    return 0;
  });
  return sortedGroups.map((g) => ({ ds, f, rows: g.rows, weighted, splitLabel: g.label, warnings: [...warnings] }));
}

/** Kolom numerik dengan listwise deletion terhadap himpunan variabel. */
export function listwise(ctx: Ctx, ids: string[]): { cols: number[][]; n: number; excluded: number; rowIdx: number[] } {
  const vars = ids.map((id) => getVar(ctx, id));
  const cols: number[][] = vars.map(() => []);
  const rowIdx: number[] = [];
  let excluded = 0;
  ctx.rows.forEach((r, i) => {
    const vals = vars.map((v) => numVal(v, r[v.id]));
    if (vals.some((x) => x === null)) { excluded++; return; }
    vals.forEach((x, j) => cols[j].push(x as number));
    rowIdx.push(i);
  });
  return { cols, n: rowIdx.length, excluded, rowIdx };
}

export function column(ctx: Ctx, id: string): number[] {
  const v = getVar(ctx, id);
  const out: number[] = [];
  for (const r of ctx.rows) { const x = numVal(v, r[v.id]); if (x !== null) out.push(x); }
  return out;
}

/** Nilai kategori unik (valid) suatu variabel, terurut. */
export function categories(ctx: Ctx, id: string): (number | string)[] {
  const v = getVar(ctx, id);
  const s = new Set<number | string>();
  for (const r of ctx.rows) { const c = r[v.id]; if (!isMissing(v, c)) s.add(c as number | string); }
  return [...s].sort((a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b))));
}

/** Kelompokkan y berdasarkan nilai grup. */
export function groupBy(ctx: Ctx, yId: string, gId: string, codes: (number | string)[]): number[][] {
  const yv = getVar(ctx, yId), gv = getVar(ctx, gId);
  const out = codes.map(() => [] as number[]);
  for (const r of ctx.rows) {
    const y = numVal(yv, r[yv.id]);
    const g = r[gv.id];
    if (y === null || isMissing(gv, g)) continue;
    const idx = codes.findIndex((c) => String(c) === String(g));
    if (idx >= 0) out[idx].push(y);
  }
  return out;
}

export function measureWarning(v: Variable, expected: 'scale' | 'categorical'): string | null {
  if (expected === 'scale' && v.measure !== 'scale') return `Variabel "${v.name}" ber-Measure ${v.measure === 'nominal' ? 'Nominal' : 'Ordinal'}. Analisis ini mengharapkan variabel numerik (Scale). Periksa Variable View.`;
  if (expected === 'categorical' && v.measure === 'scale') return `Variabel "${v.name}" ber-Measure Scale, padahal di sini dipakai sebagai variabel kelompok/kategori.`;
  return null;
}
