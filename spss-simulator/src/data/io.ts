// Import / export dataset: CSV, Excel (.xlsx/.xls), proyek METLIT (.jidni.json).
import * as XLSX from 'xlsx';
import { Cell, Dataset, Row, emptyDataset, makeVariable, Variable } from './types';
import { validateVarName } from './transform';
import { readSav } from './sav';

export function parseCSV(text: string, delimiter?: string): string[][] {
  const firstLine = text.split(/\r?\n/)[0] ?? '';
  const d = delimiter ?? ([';', '\t', ','].map((c) => [c, firstLine.split(c).length] as [string, number]).sort((a, b) => b[1] - a[1])[0][0]);
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === d) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); rows.push(row); row = []; cur = '';
    } else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ''));
}

function sanitizeName(raw: string, used: Set<string>, i: number): string {
  let n = String(raw ?? '').trim().replace(/\s+/g, '_').replace(/[^A-Za-z0-9_.@#$]/g, '');
  if (!/^[A-Za-z@#$]/.test(n)) n = 'V' + n;
  n = n.replace(/[._]+$/, '');
  if (!n || n === 'V') n = `VAR${String(i + 1).padStart(5, '0')}`;
  let base = n.slice(0, 60), k = 1;
  while (used.has(base.toLowerCase())) base = `${n.slice(0, 58)}_${k++}`;
  used.add(base.toLowerCase());
  return base;
}

function toNumber(s: string): number | null {
  const t = s.trim();
  if (t === '') return null;
  // dukung koma desimal (1,5) dan titik desimal (1.5)
  const norm = /^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(',', '.');
  const n = Number(norm);
  return Number.isFinite(n) ? n : NaN;
}

/** Bangun dataset dari matriks sel (baris pertama = nama variabel). */
export function datasetFromMatrix(matrix: (string | number | null | boolean | Date)[][], name: string, headerRow = true): Dataset {
  const ds = emptyDataset(name);
  if (!matrix.length) return ds;
  const width = Math.max(...matrix.map((r) => r.length));
  const header = headerRow ? matrix[0] : [];
  const body = headerRow ? matrix.slice(1) : matrix;
  const used = new Set<string>();
  const vars: Variable[] = [];
  for (let j = 0; j < width; j++) {
    const colVals = body.map((r) => r[j]).filter((x) => x !== null && x !== undefined && String(x).trim() !== '');
    const numeric = colVals.length > 0 && colVals.every((x) => typeof x === 'number' || (typeof x === 'string' && !Number.isNaN(toNumber(x))));
    const nm = sanitizeName(headerRow ? String(header[j] ?? '') : '', used, j);
    const nums = numeric ? colVals.map((x) => (typeof x === 'number' ? x : toNumber(String(x))!)) : [];
    const dec = numeric ? Math.min(4, Math.max(0, ...nums.map((x) => (String(x).split('.')[1] ?? '').length))) : 0;
    const distinct = new Set(nums).size;
    const v = makeVariable(nm, {
      type: numeric || colVals.length === 0 ? 'numeric' : 'string',
      decimals: dec,
      label: headerRow && String(header[j] ?? '') !== nm ? String(header[j] ?? '') : '',
      measure: !numeric ? 'nominal' : distinct <= 5 && nums.every((x) => Number.isInteger(x)) ? 'nominal' : 'scale',
    });
    if (!numeric) v.width = Math.max(8, ...colVals.map((x) => String(x).length));
    vars.push(v);
  }
  ds.variables = vars;
  ds.rows = body.map((r) => {
    const o: Row = {};
    vars.forEach((v, j) => {
      const x = r[j];
      let c: Cell = null;
      if (x === null || x === undefined || String(x).trim() === '') c = null;
      else if (v.type === 'numeric') c = typeof x === 'number' ? x : typeof x === 'boolean' ? (x ? 1 : 0) : toNumber(String(x));
      else c = String(x);
      if (typeof c === 'number' && Number.isNaN(c)) c = null;
      o[v.id] = c;
    });
    return o;
  });
  return ds;
}

export async function importFile(file: File): Promise<Dataset> {
  const name = file.name.replace(/\.[^.]+$/, '');
  if (/\.(json|jidni)$/i.test(file.name)) {
    const proj = JSON.parse(await file.text());
    if (proj.dataset) return proj.dataset as Dataset;
    throw new Error('Berkas JSON bukan proyek METLIT JIDNI.');
  }
  if (/\.(csv|txt|tsv)$/i.test(file.name)) return datasetFromMatrix(parseCSV(await file.text()), name);
  if (/\.(xlsx|xls|ods)$/i.test(file.name)) {
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const m = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null }) as (string | number | null)[][];
    return datasetFromMatrix(m, name);
  }
  if (/\.sav$/i.test(file.name)) return readSav(new Uint8Array(await file.arrayBuffer()), file.name);
  throw new Error('Format berkas tidak dikenal. Gunakan .csv, .xlsx, .xls, atau proyek .jidni.json.');
}

export function datasetToMatrix(ds: Dataset, useLabels = false): (string | number | null)[][] {
  const head = ds.variables.map((v) => v.name);
  const body = ds.rows.map((r) =>
    ds.variables.map((v) => {
      const c = r[v.id];
      if (useLabels && c !== null) { const l = v.values.find((x) => String(x.value) === String(c)); if (l) return l.label; }
      return c;
    }),
  );
  return [head, ...body];
}

export function toCSV(ds: Dataset, delimiter = ',', decimalComma = false, useLabels = false): string {
  return datasetToMatrix(ds, useLabels)
    .map((r) => r.map((c) => {
      if (c === null) return '';
      let s = typeof c === 'number' && decimalComma ? String(c).replace('.', ',') : String(c);
      if (s.includes(delimiter) || s.includes('"') || s.includes('\n')) s = '"' + s.replace(/"/g, '""') + '"';
      return s;
    }).join(delimiter))
    .join('\n');
}

export function toXLSXBlob(ds: Dataset): Blob {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(datasetToMatrix(ds)), 'Data');
  const dict = [['Name', 'Type', 'Width', 'Decimals', 'Label', 'Values', 'Missing', 'Measure'], ...ds.variables.map((v) => [v.name, v.type, v.width, v.decimals, v.label, v.values.map((x) => `${x.value}=${x.label}`).join('; '), v.missing.type === 'none' ? 'None' : v.missing.values.join(', '), v.measure])];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(dict), 'Variable View');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

const ALLOWED = /\.(gif|png|jpg|jpeg|webp|mp4|webm|txt|json|md|docx|pptx|epub|csv|ttf|html|svg|pdf|xlsx|zip)$/i;
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
/** ZIP sederhana (metode store) berisi satu berkas. */
export function zipSingle(name: string, data: Uint8Array): Uint8Array {
  let crc = 0xffffffff;
  for (const b of data) crc = CRC[(crc ^ b) & 0xff] ^ (crc >>> 8);
  crc = (crc ^ 0xffffffff) >>> 0;
  const fn = new TextEncoder().encode(name);
  const out = new Uint8Array(30 + fn.length + data.length + 46 + fn.length + 22);
  const dv = new DataView(out.buffer);
  let p = 0;
  const hdr = (sig: number, central: boolean) => {
    dv.setUint32(p, sig, true); p += 4;
    if (central) { dv.setUint16(p, 20, true); p += 2; }
    dv.setUint16(p, 20, true); dv.setUint16(p + 2, 0x0800, true); dv.setUint16(p + 4, 0, true); dv.setUint32(p + 6, 0x00210000, true); p += 10;
    dv.setUint32(p, crc, true); dv.setUint32(p + 4, data.length, true); dv.setUint32(p + 8, data.length, true); dv.setUint16(p + 12, fn.length, true); dv.setUint16(p + 14, 0, true); p += 16;
  };
  hdr(0x04034b50, false); out.set(fn, p); p += fn.length; out.set(data, p); p += data.length;
  const cd = p;
  hdr(0x02014b50, true); dv.setUint16(p, 0, true); dv.setUint16(p + 2, 0, true); dv.setUint16(p + 4, 0, true); dv.setUint32(p + 6, 0, true); dv.setUint32(p + 10, 0, true); p += 14; out.set(fn, p); p += fn.length;
  dv.setUint32(p, 0x06054b50, true); dv.setUint16(p + 8, 1, true); dv.setUint16(p + 10, 1, true); dv.setUint32(p + 12, p - cd, true); dv.setUint32(p + 16, cd, true);
  return out;
}

type DL = { save: (o: { filename: string; data: Blob | Uint8Array | string }) => Promise<unknown> } | null;
let dlCap: Promise<DL> | null = null;
const getDownloads = (): Promise<DL> => {
  const c = (window as unknown as { claude?: { use?: (n: string) => Promise<unknown> } }).claude;
  if (!c?.use) return Promise.resolve(null);
  return (dlCap ??= c.use('downloads').then((x) => x as DL).catch(() => null));
};

/** Unduh berkas. Di dalam viewer artifact claude.ai memakai capability `downloads`
 *  (ekstensi di luar daftar izin, mis. .sav/.sps, dikemas dalam .zip). */
export async function download(name: string, data: Blob | string, mime = 'text/plain;charset=utf-8') {
  const blob = typeof data === 'string' ? new Blob([data], { type: mime }) : data;
  const dl = await getDownloads();
  if (dl) {
    let filename = name, payload: Blob | Uint8Array = blob;
    if (!ALLOWED.test(name)) { filename = name.replace(/\.[^.]+$/, '') + '.zip'; payload = zipSingle(name, new Uint8Array(await blob.arrayBuffer())); }
    try { await dl.save({ filename, data: payload }); } catch (e) {
      const code = (e as { code?: string }).code;
      if (code !== 'declined') alert(code === 'host_unavailable' ? 'Aplikasi ini tidak dapat menyimpan berkas. Buka artifact di browser/komputer.' : `Berkas tidak dapat disimpan (${code ?? 'error'}).`);
    }
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = accept;
    inp.onchange = () => resolve(inp.files?.[0] ?? null);
    inp.click();
  });
}

/** Tempel dari Excel: teks TSV → matriks. */
export function parseClipboardTable(text: string): string[][] {
  return text.replace(/\r/g, '').replace(/\n$/, '').split('\n').map((l) => l.split('\t'));
}

export { validateVarName };
