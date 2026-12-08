export type Measure = 'nominal' | 'ordinal' | 'scale';
export type VarType = 'numeric' | 'string';
export type Role = 'input' | 'target' | 'both' | 'none' | 'partition' | 'split';
export type Align = 'left' | 'right' | 'center';

export interface Variable {
  name: string;
  type: VarType;
  width: number;
  decimals: number;
  label: string;
  values: Record<string, string>; // kode -> label
  missing: number[]; // nilai user-missing diskret
  columns: number;
  align: Align;
  measure: Measure;
  role: Role;
}

export type Cell = number | string | null; // null = system-missing

export interface Dataset {
  key: string; // 'stroke' | 'diabetes' | custom
  fileName: string; // mis. stroke_valid.sav
  simulated: boolean;
  seed?: number;
  note?: string;
  variables: Variable[];
  rows: Cell[][];
}

export function makeVar(p: Partial<Variable> & { name: string }): Variable {
  return {
    type: 'numeric', width: 8, decimals: 0, label: '', values: {}, missing: [], columns: 9,
    align: 'right', measure: 'scale', role: 'input', ...p,
  };
}

/** Nilai valid numerik dari satu sel (null jika missing). */
export function numVal(v: Variable, c: Cell): number | null {
  if (c === null || c === '' || c === undefined) return null;
  const n = typeof c === 'number' ? c : Number(c);
  if (!isFinite(n)) return null;
  if (v.missing.includes(n)) return null;
  return n;
}

export function valueLabel(v: Variable, val: number | string | null): string {
  if (val === null || val === undefined) return '';
  const k = String(val);
  return v.values[k] ?? k;
}

export function cloneDataset(d: Dataset): Dataset {
  return JSON.parse(JSON.stringify(d));
}
