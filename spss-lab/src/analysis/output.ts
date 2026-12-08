// Model output ala IBM SPSS Output Viewer.
export interface TCell {
  t: string;
  cs?: number; // colspan
  rs?: number; // rowspan
  h?: boolean; // header / label baris
  a?: 'l' | 'r' | 'c';
  hl?: boolean; // disorot (dipakai tutorial untuk "baca angka ini")
}

export interface SpssTable {
  title: string;
  header: TCell[][];
  body: TCell[][];
  footnotes?: string[];
}

export interface HistChart {
  type: 'histogram';
  title: string;
  varLabel: string;
  bins: { x0: number; x1: number; count: number }[];
  mean: number; sd: number; n: number; normal: boolean;
}
export interface QQChart { type: 'qq'; title: string; varLabel: string; points: { x: number; z: number }[]; mean: number; sd: number }
export interface BoxChart {
  type: 'box'; title: string; varLabel: string;
  groups: { label: string; q1: number; med: number; q3: number; lo: number; hi: number; out: number[] }[];
}
export type Chart = HistChart | QQChart | BoxChart;

export type OutputItem =
  | { kind: 'table'; table: SpssTable }
  | { kind: 'chart'; chart: Chart }
  | { kind: 'text'; title: string; text: string }
  | { kind: 'warning'; title: string; text: string };

export type ProcKind =
  | 'frequencies' | 'descriptives' | 'explore' | 'crosstabs' | 'ttest' | 'paired' | 'mannwhitney'
  | 'correlations' | 'histogram' | 'log';

export interface OutputBlock {
  id: string;
  proc: ProcKind;
  title: string;
  syntax: string;
  datasetName: string;
  datasetKey: string;
  dataVersion: number;
  time: string;
  items: OutputItem[];
  meta: Record<string, unknown>;
}

// --------------------------------------------------------- format angka ala SPSS
export function spss(x: number | null | undefined, dec: number): string {
  if (x === null || x === undefined || Number.isNaN(x)) return '';
  if (!isFinite(x)) return x > 0 ? 'Infinity' : '-Infinity';
  let s = x.toFixed(dec);
  if (/^-?0\.\d+$/.test(s)) s = s.replace('0.', '.');
  if (/^-\.0+$/.test(s)) s = s.slice(1);
  return s;
}
export const fmtSig = (p: number) => (Number.isNaN(p) ? '' : p < 0.0005 ? '.000' : spss(p, 3));
export const fmtInt = (n: number) => String(Math.round(n));
export const fmtPct = (x: number) => x.toFixed(1);

// Format untuk teks Bahasa Indonesia (desimal koma)
export function id(x: number, dec: number): string {
  if (Number.isNaN(x)) return '-';
  return x.toFixed(dec).replace('.', ',');
}
export function idP(p: number): string {
  if (p < 0.001) return 'p < 0,001';
  return 'p = ' + id(p, 3);
}
export function idPshort(p: number): string {
  if (p < 0.001) return '< 0,001';
  return id(p, 3);
}
