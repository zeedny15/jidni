export type Cell = number | string | null;
export type VarType = 'numeric' | 'string' | 'date';
export type Measure = 'nominal' | 'ordinal' | 'scale';
export type Align = 'left' | 'right' | 'center';
export type Role = 'input' | 'target' | 'both' | 'none' | 'partition' | 'split';

export interface MissingSpec {
  type: 'none' | 'discrete' | 'range' | 'range+1';
  values: number[];
  low?: number;
  high?: number;
}

export interface Variable {
  id: string;
  name: string;
  type: VarType;
  width: number;
  decimals: number;
  label: string;
  values: { value: number | string; label: string }[];
  missing: MissingSpec;
  columns: number;
  align: Align;
  measure: Measure;
  role: Role;
}

export type Row = Record<string, Cell>;

export interface Dataset {
  id: string;
  name: string;
  /** keterangan sumber (mis. "Dataset simulasi A — Bab 2") */
  source?: string;
  simulated?: boolean;
  variables: Variable[];
  rows: Row[];
  weightVar: string | null; // id variabel
  filterVar: string | null; // id variabel filter (Select Cases → filter)
  splitVars: string[]; // id variabel
  splitMode: 'compare' | 'organize' | null;
}

let counter = 0;
export const uid = (p = 'v') => `${p}${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function makeVariable(name: string, partial: Partial<Variable> = {}): Variable {
  const type = partial.type ?? 'numeric';
  return {
    id: uid('v'),
    name,
    type,
    width: type === 'string' ? 24 : 8,
    decimals: type === 'string' ? 0 : 2,
    label: '',
    values: [],
    missing: { type: 'none', values: [] },
    columns: 8,
    align: type === 'string' ? 'left' : 'right',
    measure: type === 'string' ? 'nominal' : 'scale',
    role: 'input',
    ...partial,
  };
}

export function emptyDataset(name = 'Untitled1'): Dataset {
  return { id: uid('d'), name, variables: [], rows: [], weightVar: null, filterVar: null, splitVars: [], splitMode: null };
}

/** Nilai valid untuk analisis: null, sel kosong, string pada numeric, dan user-missing → null. */
export function isMissing(v: Variable, c: Cell): boolean {
  if (c === null || c === undefined || c === '') return true;
  if (v.type === 'numeric') {
    if (typeof c !== 'number' || !Number.isFinite(c)) return true;
    const m = v.missing;
    if (m.type === 'discrete' && m.values.includes(c)) return true;
    if ((m.type === 'range' || m.type === 'range+1') && m.low !== undefined && m.high !== undefined && c >= m.low && c <= m.high) return true;
    if (m.type === 'range+1' && m.values.includes(c)) return true;
  } else {
    const m = v.missing;
    if (m.type === 'discrete' && m.values.map(String).includes(String(c))) return true;
  }
  return false;
}

export function valueLabel(v: Variable, c: Cell): string | null {
  if (c === null || c === undefined) return null;
  const hit = v.values.find((x) => String(x.value) === String(c));
  return hit ? hit.label : null;
}
