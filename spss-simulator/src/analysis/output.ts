// Model Output Viewer: pivot table, chart, teks, dan Interpretation Assistant.
import { uid } from '../data/types';

export type NumKind = 'num' | 'p' | 'int' | 'pct' | 'text';
export interface VCell {
  t?: string; // teks
  v?: number | null; // angka mentah
  dp?: number;
  k?: NumKind;
  sup?: string; // huruf footnote
  stub?: boolean;
  colSpan?: number;
  rowSpan?: number;
  hl?: boolean; // sorot (mis. Sig. < α)
  lb?: boolean; // tanda * (batas bawah) seperti 0,200*
  pct?: boolean; // tambahkan '%'
}
export interface PivotTable {
  kind: 'table';
  id: string;
  title: string;
  header: VCell[][];
  body: VCell[][];
  footnotes: string[];
  key?: string; // kunci untuk tutorial/latihan (mis. 'ttest.independent')
  values?: Record<string, number>; // angka penting untuk pemeriksaan otomatis
  hidden?: boolean;
  orig?: { header: VCell[][]; body: VCell[][] }; // tersimpan saat tabel di-pivot (transpose)
}
export type ChartSpec =
  | { type: 'histogram'; values: number[]; xLabel: string; normal?: { mean: number; sd: number; n: number } }
  | { type: 'qq'; points: { x: number; y: number }[]; xLabel: string; yLabel: string; line: { a: number; b: number } }
  | { type: 'detrended'; points: { x: number; y: number }[]; xLabel: string }
  | { type: 'boxplot'; groups: { label: string; min: number; q1: number; med: number; q3: number; max: number; outliers: { v: number; c: number; extreme: boolean }[] }[]; yLabel: string; xLabel?: string }
  | { type: 'scatter'; points: { x: number; y: number; g?: string }[]; xLabel: string; yLabel: string; fit?: { a: number; b: number; r2: number } }
  | { type: 'bar'; bars: { label: string; value: number; group?: string }[]; yLabel: string; xLabel?: string }
  | { type: 'pie'; slices: { label: string; value: number }[] }
  | { type: 'line'; points: { label: string; value: number; group?: string }[]; yLabel: string; xLabel: string }
  | { type: 'xy'; series: XYSeries[]; xLabel: string; yLabel: string; xRange?: [number, number]; yRange?: [number, number]; diagonal?: boolean; catX?: string[] }
  | { type: 'errorbar'; items: { label: string; mean: number; lo: number; hi: number; group?: string }[]; yLabel: string; xLabel: string };
export interface XYSeries { name: string; points: { x: number; y: number }[]; step?: boolean; dashed?: boolean; dots?: boolean; noLine?: boolean; marks?: { x: number; y: number }[] }
export interface ChartItem { kind: 'chart'; id: string; title: string; chart: ChartSpec; hidden?: boolean }
export interface TextItem { kind: 'text'; id: string; title: string; text: string; level?: 'info' | 'warning' | 'notes'; hidden?: boolean }
export type OutputItem = PivotTable | ChartItem | TextItem;

export interface InterpStep { label: string; value: string; where: string; meaning: string }
export interface Interp {
  title: string;
  steps: InterpStep[];
  decision?: string;
  conclusion: string;
  report?: string;
  cautions: string[];
}
export interface OutputGroup {
  id: string;
  procedure: string; // mis. 'T-Test'
  title: string;
  time: number;
  datasetName: string;
  items: OutputItem[];
  interp: Interp[];
  spec?: unknown;
  syntax?: string;
  collapsed?: boolean;
}

/** Pivot "Transpose Rows and Columns" seperti Pivoting Trays SPSS (rowSpan diabaikan). */
export function transposeTable(t: PivotTable): PivotTable {
  if (t.orig) return { ...t, header: t.orig.header, body: t.orig.body, orig: undefined };
  const expand = (r: VCell[]) => r.flatMap((c) => [{ ...c, colSpan: undefined }, ...Array.from({ length: (c.colSpan ?? 1) - 1 }, () => ({ t: '' } as VCell))]);
  const grid = [...t.header, ...t.body].map(expand);
  const w = Math.max(...grid.map((r) => r.length));
  const h = t.header.length;
  const tr: VCell[][] = Array.from({ length: w }, (_, j) => grid.map((r, i) => { const c = r[j] ?? { t: '' }; return i < h ? { ...c, stub: true } : { ...c, stub: false }; }));
  return { ...t, header: tr.slice(0, 1).map((r) => r.map((c) => ({ ...c, stub: false }))), body: tr.slice(1), orig: { header: t.header, body: t.body } };
}

export interface FormatSettings {
  decimal: ',' | '.';
  leadingZero: boolean;
  pStyle: 'lt' | 'spss';
  alpha: number;
  /** Edit → Options → Output Labels: tampilkan variabel sebagai label, nama, atau keduanya */
  varDisplay?: 'labels' | 'names' | 'both';
}
export const DEFAULT_FORMAT: FormatSettings = { decimal: ',', leadingZero: true, pStyle: 'lt', alpha: 0.05 };

export function fmtNum(v: number | null | undefined, dp: number, f: FormatSettings): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '.';
  if (!Number.isFinite(v)) return v > 0 ? '∞' : '-∞';
  let s = (Math.abs(v) < 0.5 * 10 ** -dp ? 0 : v).toFixed(dp);
  if (s === '-0' || /^-0[.,]0*$/.test(s)) s = s.slice(1);
  if (!f.leadingZero) s = s.replace(/^(-?)0\./, '$1.');
  if (f.decimal === ',') {
    const [a, b] = s.split('.');
    s = b !== undefined ? `${a},${b}` : a;
  }
  return s;
}
export function fmtP(p: number | null | undefined, f: FormatSettings, dp = 3): string {
  if (p === null || p === undefined || Number.isNaN(p)) return '.';
  if (f.pStyle === 'lt' && p < 0.001) return `<${fmtNum(0.001, 3, f)}`;
  return fmtNum(p, dp, f);
}
/** Teks p untuk kalimat: "p = 0,013" atau "p < 0,001". */
export function pText(p: number, f: FormatSettings): string {
  return p < 0.001 ? `p < ${fmtNum(0.001, 3, f)}` : `p = ${fmtNum(p, 3, f)}`;
}
export function cellText(c: VCell, f: FormatSettings): string {
  if (c.t !== undefined) return c.t;
  if (c.v === undefined) return '';
  let s: string;
  switch (c.k) {
    case 'p': s = fmtP(c.v, f, c.dp ?? 3); break;
    case 'int': s = c.v === null ? '.' : fmtNum(c.v, 0, f); break;
    default: s = fmtNum(c.v, c.dp ?? 3, f);
  }
  if (c.pct) s += '%';
  if (c.lb) s += '*';
  return s;
}

// ---------------- builder ----------------
export const T = (t: string, extra: Partial<VCell> = {}): VCell => ({ t, ...extra });
export const S = (t: string, extra: Partial<VCell> = {}): VCell => ({ t, stub: true, ...extra });
export const N = (v: number | null | undefined, dp = 3, extra: Partial<VCell> = {}): VCell => ({ v: v ?? null, dp, k: 'num', ...extra });
export const I = (v: number | null | undefined, extra: Partial<VCell> = {}): VCell => ({ v: v ?? null, k: 'int', ...extra });
export const P = (v: number | null | undefined, alpha = 0.05, extra: Partial<VCell> = {}): VCell => ({ v: v ?? null, k: 'p', hl: v !== null && v !== undefined && v < alpha, ...extra });
export const E = (): VCell => ({ t: '' });

export function table(title: string, header: VCell[][], body: VCell[][], footnotes: string[] = [], key?: string, values?: Record<string, number>): PivotTable {
  return { kind: 'table', id: uid('t'), title, header, body, footnotes, key, values };
}
export const chart = (title: string, c: ChartSpec): ChartItem => ({ kind: 'chart', id: uid('c'), title, chart: c });
export const text = (title: string, t: string, level: TextItem['level'] = 'info'): TextItem => ({ kind: 'text', id: uid('x'), title, text: t, level });

export function tableToTSV(t: PivotTable, f: FormatSettings): string {
  const lines: string[] = [t.title];
  const grid = (rows: VCell[][]) => rows.map((r) => r.flatMap((c) => [cellText(c, f), ...Array((c.colSpan ?? 1) - 1).fill('')]).join('\t'));
  lines.push(...grid(t.header), ...grid(t.body), ...t.footnotes);
  return lines.join('\n');
}

export function tableToHTML(t: PivotTable, f: FormatSettings): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const td = (c: VCell, tag: string) => `<${tag}${c.colSpan ? ` colspan="${c.colSpan}"` : ''}${c.rowSpan ? ` rowspan="${c.rowSpan}"` : ''} style="border:1px solid #bbb;padding:2px 6px;${c.stub || tag === 'th' ? 'text-align:left;' : 'text-align:right;'}">${esc(cellText(c, f))}${c.sup ? `<sup>${c.sup}</sup>` : ''}</${tag}>`;
  return `<table style="border-collapse:collapse;font:12px Arial;margin:8px 0"><caption style="font-weight:bold;padding:4px">${esc(t.title)}</caption><thead>${t.header.map((r) => `<tr>${r.map((c) => td(c, 'th')).join('')}</tr>`).join('')}</thead><tbody>${t.body.map((r) => `<tr>${r.map((c) => td(c, 'td')).join('')}</tr>`).join('')}</tbody></table>${t.footnotes.map((x) => `<div style="font:11px Arial">${esc(x)}</div>`).join('')}`;
}
