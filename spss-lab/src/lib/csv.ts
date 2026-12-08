import { Cell, Dataset, Variable, makeVar } from '../data/types';

export function parseDelimited(text: string): string[][] {
  const first = text.split(/\r?\n/)[0] ?? '';
  const delim = first.includes('\t') ? '\t' : (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); rows.push(row); row = []; cur = '';
    } else cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const toNum = (s: string): number | null => {
  const t = s.trim();
  if (t === '' || t === '.') return null;
  const n = Number(t.replace(',', '.'));
  return isFinite(n) ? n : NaN;
};

export function csvToDataset(text: string, fileName: string): Dataset {
  const rows = parseDelimited(text);
  if (rows.length < 2) throw new Error('CSV kosong atau tidak punya baris data.');
  const head = rows[0].map((h, i) => sanitizeName(h || `VAR${String(i + 1).padStart(5, '0')}`));
  const body = rows.slice(1);
  const variables: Variable[] = head.map((name, j) => {
    const col = body.map((r) => r[j] ?? '');
    const numeric = col.every((c) => { const n = toNum(c); return n === null || !Number.isNaN(n); });
    if (!numeric) {
      // string -> kode numerik dengan value label (seperti Automatic Recode)
      const cats = [...new Set(col.filter((c) => c.trim() !== ''))].sort();
      const values: Record<string, string> = {};
      cats.forEach((c, k) => (values[String(k + 1)] = c));
      return makeVar({ name, label: rows[0][j], values, measure: 'nominal' });
    }
    const nums = col.map(toNum).filter((x): x is number => x !== null);
    const distinct = new Set(nums).size;
    const dec = Math.min(4, Math.max(0, ...nums.map((x) => (String(x).split('.')[1] ?? '').length)));
    return makeVar({ name, label: '', decimals: dec, measure: distinct <= 5 ? 'nominal' : 'scale' });
  });
  const data: Cell[][] = body.map((r) => variables.map((v, j) => {
    const raw = r[j] ?? '';
    if (Object.keys(v.values).length && Number.isNaN(toNum(raw) as number)) {
      const k = Object.entries(v.values).find(([, l]) => l === raw)?.[0];
      return k ? Number(k) : null;
    }
    return toNum(raw);
  }));
  return { key: 'custom', fileName, simulated: false, variables, rows: data, note: `Diimpor dari ${fileName}.` };
}

export function sanitizeName(s: string): string {
  let n = s.trim().replace(/[^A-Za-z0-9_.@#$]/g, '_');
  if (!/^[A-Za-z@#$]/.test(n)) n = 'v' + n;
  return n.slice(0, 64);
}

export function datasetToCsv(ds: Dataset, labels = false): string {
  const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const lines = [ds.variables.map((v) => esc(v.name)).join(',')];
  for (const r of ds.rows) lines.push(r.map((c, j) => {
    if (c === null) return '';
    const v = ds.variables[j];
    if (labels && v.values[String(c)]) return esc(v.values[String(c)]);
    return esc(String(c));
  }).join(','));
  return lines.join('\n');
}

export function download(name: string, text: string, mime = 'text/csv') {
  const blob = new Blob([text], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
