// Operasi menu Data & Transform — fungsi murni (Dataset → Dataset).
import { Cell, Dataset, Row, Variable, isMissing, makeVariable, uid } from './types';
import { evaluate, parse, Val } from './expr';

export const varByName = (ds: Dataset, name: string) => ds.variables.find((v) => v.name.toLowerCase() === name.toLowerCase());
export const varById = (ds: Dataset, id: string) => ds.variables.find((v) => v.id === id);

export function validateVarName(name: string, ds: Dataset, exceptId?: string): string | null {
  if (!name) return 'Nama variabel tidak boleh kosong.';
  if (/\s/.test(name)) return 'Nama variabel tidak boleh mengandung spasi. Gunakan garis bawah, mis. tekanan_darah.';
  if (!/^[A-Za-z@#$][A-Za-z0-9_.@#$]*$/.test(name)) return 'Nama harus diawali huruf dan hanya berisi huruf, angka, titik, atau garis bawah.';
  if (name.endsWith('.') || name.endsWith('_')) return 'Nama variabel tidak boleh diakhiri titik atau garis bawah.';
  if (name.length > 64) return 'Nama variabel maksimal 64 karakter.';
  if (['ALL', 'AND', 'BY', 'EQ', 'GE', 'GT', 'LE', 'LT', 'NE', 'NOT', 'OR', 'TO', 'WITH'].includes(name.toUpperCase())) return `"${name}" adalah kata kunci SPSS dan tidak boleh dipakai.`;
  const dup = ds.variables.find((v) => v.name.toLowerCase() === name.toLowerCase() && v.id !== exceptId);
  if (dup) return `Nama "${name}" sudah dipakai variabel lain.`;
  return null;
}

export function nextVarName(ds: Dataset, base = 'VAR'): string {
  let i = 1;
  while (ds.variables.some((v) => v.name.toLowerCase() === `${base}${String(i).padStart(5, '0')}`.toLowerCase())) i++;
  return `${base}${String(i).padStart(5, '0')}`;
}

/** Konversi teks input sel menjadi nilai sesuai tipe variabel. */
export function parseCellInput(v: Variable, text: string, decimalComma: boolean): Cell {
  const s = text.trim();
  if (s === '' || s === '.') return null;
  if (v.type === 'string') return text;
  let t = s;
  if (decimalComma) t = t.replace(/\./g, '').replace(',', '.');
  else t = t.replace(/,/g, '');
  // juga terima titik desimal meski mode koma (bila tidak ada koma)
  if (decimalComma && !s.includes(',') && /^-?\d+\.\d+$/.test(s)) t = s;
  const n = Number(t);
  if (!Number.isFinite(n)) {
    // izinkan mengetik label nilai, mis. "Laki-laki"
    const hit = v.values.find((x) => x.label.toLowerCase() === s.toLowerCase());
    if (hit && typeof hit.value === 'number') return hit.value;
    throw new Error(`"${text}" bukan angka. Variabel ${v.name} bertipe Numeric — ubah Type menjadi String di Variable View bila ingin menyimpan teks.`);
  }
  return n;
}

export function insertVariable(ds: Dataset, at: number, v?: Variable): Dataset {
  const nv = v ?? makeVariable(nextVarName(ds));
  const variables = [...ds.variables];
  variables.splice(at, 0, nv);
  return { ...ds, variables, rows: ds.rows.map((r) => ({ ...r, [nv.id]: null })) };
}
export function deleteVariables(ds: Dataset, ids: string[]): Dataset {
  return {
    ...ds,
    variables: ds.variables.filter((v) => !ids.includes(v.id)),
    rows: ds.rows.map((r) => { const o = { ...r }; ids.forEach((id) => delete o[id]); return o; }),
    weightVar: ds.weightVar && ids.includes(ds.weightVar) ? null : ds.weightVar,
    filterVar: ds.filterVar && ids.includes(ds.filterVar) ? null : ds.filterVar,
    splitVars: ds.splitVars.filter((s) => !ids.includes(s)),
  };
}
export function insertCases(ds: Dataset, at: number, count = 1): Dataset {
  const rows = [...ds.rows];
  const blank = () => Object.fromEntries(ds.variables.map((v) => [v.id, null])) as Row;
  rows.splice(at, 0, ...Array.from({ length: count }, blank));
  return { ...ds, rows };
}
export function deleteCases(ds: Dataset, idx: number[]): Dataset {
  const set = new Set(idx);
  return { ...ds, rows: ds.rows.filter((_, i) => !set.has(i)) };
}
export function ensureRows(ds: Dataset, n: number): Dataset {
  if (ds.rows.length >= n) return ds;
  return insertCases(ds, ds.rows.length, n - ds.rows.length);
}

export function setCell(ds: Dataset, row: number, varId: string, value: Cell): Dataset {
  let d = ensureRows(ds, row + 1);
  const rows = [...d.rows];
  rows[row] = { ...rows[row], [varId]: value };
  d = { ...d, rows };
  return d;
}

export function updateVariable(ds: Dataset, id: string, patch: Partial<Variable>): Dataset {
  const old = varById(ds, id)!;
  const nv = { ...old, ...patch };
  let rows = ds.rows;
  if (patch.type && patch.type !== old.type) {
    rows = ds.rows.map((r) => {
      const c = r[id];
      if (c === null) return r;
      if (patch.type === 'string') return { ...r, [id]: String(c) };
      const n = Number(String(c).replace(',', '.'));
      return { ...r, [id]: Number.isFinite(n) ? n : null };
    });
    if (patch.type === 'string') { nv.measure = 'nominal'; nv.align = 'left'; nv.decimals = 0; }
    else { nv.align = 'right'; }
  }
  return { ...ds, variables: ds.variables.map((v) => (v.id === id ? nv : v)), rows };
}

export function moveVariable(ds: Dataset, from: number, to: number): Dataset {
  const variables = [...ds.variables];
  const [v] = variables.splice(from, 1);
  variables.splice(to, 0, v);
  return { ...ds, variables };
}

/** Lookup baris → fungsi pencarian nilai berdasarkan nama variabel. */
export function rowLookup(ds: Dataset, r: Row) {
  const map = new Map(ds.variables.map((v) => [v.name.toLowerCase(), v]));
  return (name: string): Val | undefined => {
    if (name === '$casenum') return null;
    const v = map.get(name);
    if (!v) return undefined;
    const c = r[v.id];
    return isMissing(v, c) ? null : (c as Val);
  };
}

export interface ComputeSpec {
  target: string;
  expression: string;
  ifCondition?: string;
  label?: string;
  type?: 'numeric' | 'string';
}

export function computeVariable(ds: Dataset, spec: ComputeSpec): { ds: Dataset; created: boolean; changed: number } {
  const ast = parse(spec.expression);
  const cond = spec.ifCondition?.trim() ? parse(spec.ifCondition) : null;
  let target = varByName(ds, spec.target);
  let d = ds;
  let created = false;
  if (!target) {
    const err = validateVarName(spec.target, ds);
    if (err) throw new Error(err);
    target = makeVariable(spec.target, { type: spec.type ?? 'numeric', label: spec.label ?? '', decimals: 2 });
    d = insertVariable(d, d.variables.length, target);
    created = true;
  } else if (spec.label) {
    d = updateVariable(d, target.id, { label: spec.label });
  }
  let changed = 0;
  const tid = target.id;
  const isString = target.type === 'string';
  const rows = d.rows.map((r, i) => {
    const look = rowLookup(d, r);
    const lookup = (n: string) => (n === '$casenum' ? i + 1 : look(n));
    if (cond) {
      const c = evaluate(cond, lookup);
      if (!(typeof c === 'number' && c !== 0)) return r;
    }
    let val = evaluate(ast, lookup);
    if (!isString && typeof val === 'string') { const n = Number(val); val = Number.isFinite(n) ? n : null; }
    if (isString && val !== null) val = String(val);
    changed++;
    return { ...r, [tid]: val as Cell };
  });
  // desimal otomatis: bila hasil bilangan bulat semua → 0 desimal
  const out = { ...d, rows };
  if (created && !isString) {
    const vals = rows.map((r) => r[tid]).filter((x): x is number => typeof x === 'number');
    const allInt = vals.length > 0 && vals.every((x) => Math.abs(x - Math.round(x)) < 1e-9);
    return { ds: updateVariable(out, tid, { decimals: allInt ? 0 : 2 }), created, changed };
  }
  return { ds: out, created, changed };
}

// ----------------------- Recode -----------------------
export type OldValue =
  | { kind: 'value'; value: number | string }
  | { kind: 'sysmis' }
  | { kind: 'missing' }
  | { kind: 'range'; low: number; high: number }
  | { kind: 'lowest'; high: number }
  | { kind: 'highest'; low: number }
  | { kind: 'else' };
export type NewValue = { kind: 'value'; value: number | string } | { kind: 'sysmis' } | { kind: 'copy' };
export interface RecodeRule { old: OldValue; new: NewValue }

export function describeOld(o: OldValue): string {
  switch (o.kind) {
    case 'value': return String(o.value);
    case 'sysmis': return 'SYSMIS';
    case 'missing': return 'MISSING';
    case 'range': return `${o.low} thru ${o.high}`;
    case 'lowest': return `Lowest thru ${o.high}`;
    case 'highest': return `${o.low} thru Highest`;
    case 'else': return 'ELSE';
  }
}
export function describeNew(n: NewValue): string {
  return n.kind === 'value' ? String(n.value) : n.kind === 'sysmis' ? 'SYSMIS' : 'Copy';
}

export function applyRules(v: Variable, c: Cell, rules: RecodeRule[]): { hit: boolean; val: Cell } {
  const miss = isMissing(v, c);
  for (const r of rules) {
    const o = r.old;
    let match = false;
    if (o.kind === 'sysmis') match = c === null;
    else if (o.kind === 'missing') match = miss;
    else if (o.kind === 'else') match = true;
    else if (!miss || o.kind === 'value') {
      if (o.kind === 'value') match = c !== null && String(c) === String(o.value);
      else if (typeof c === 'number') {
        if (o.kind === 'range') match = c >= o.low && c <= o.high;
        if (o.kind === 'lowest') match = c <= o.high;
        if (o.kind === 'highest') match = c >= o.low;
      }
    }
    if (match) {
      const val = r.new.kind === 'value' ? r.new.value : r.new.kind === 'sysmis' ? null : c;
      return { hit: true, val };
    }
  }
  return { hit: false, val: c };
}

export function recodeSame(ds: Dataset, varIds: string[], rules: RecodeRule[], ifCondition?: string): Dataset {
  const cond = ifCondition?.trim() ? parse(ifCondition) : null;
  const rows = ds.rows.map((r) => {
    if (cond) { const c = evaluate(cond, rowLookup(ds, r)); if (!(typeof c === 'number' && c !== 0)) return r; }
    const o = { ...r };
    for (const id of varIds) {
      const v = varById(ds, id)!;
      const res = applyRules(v, r[id], rules);
      if (res.hit) o[id] = res.val;
    }
    return o;
  });
  return { ...ds, rows };
}

export interface RecodeDiffMap { sourceId: string; name: string; label: string }
export function recodeDifferent(ds: Dataset, maps: RecodeDiffMap[], rules: RecodeRule[], outputString = false, ifCondition?: string): Dataset {
  let d = ds;
  const cond = ifCondition?.trim() ? parse(ifCondition) : null;
  for (const m of maps) {
    let target = varByName(d, m.name);
    if (!target) {
      const err = validateVarName(m.name, d);
      if (err) throw new Error(err);
      target = makeVariable(m.name, { type: outputString ? 'string' : 'numeric', label: m.label, decimals: 0, measure: 'ordinal' });
      d = insertVariable(d, d.variables.length, target);
    }
    const src = varById(d, m.sourceId)!;
    const tid = target.id;
    const dd = d;
    d = {
      ...d,
      rows: d.rows.map((r) => {
        if (cond) { const c = evaluate(cond, rowLookup(dd, r)); if (!(typeof c === 'number' && c !== 0)) return r; }
        const res = applyRules(src, r[m.sourceId], rules);
        return { ...r, [tid]: res.hit ? res.val : null };
      }),
    };
  }
  return d;
}

/** Automatic Recode: nilai unik (string/angka) → kode 1..k dengan value label. */
export function autoRecode(ds: Dataset, sourceId: string, newName: string, descending = false): Dataset {
  const src = varById(ds, sourceId)!;
  const err = validateVarName(newName, ds);
  if (err) throw new Error(err);
  const uniq = [...new Set(ds.rows.map((r) => r[sourceId]).filter((c) => !isMissing(src, c)))] as (string | number)[];
  uniq.sort((a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b))));
  if (descending) uniq.reverse();
  const code = new Map(uniq.map((u, i) => [String(u), i + 1]));
  const nv = makeVariable(newName, {
    label: src.label || src.name, decimals: 0, measure: 'nominal',
    values: uniq.map((u, i) => ({ value: i + 1, label: (src.values.find((x) => String(x.value) === String(u))?.label) ?? String(u) })),
  });
  const d = insertVariable(ds, ds.variables.length, nv);
  return { ...d, rows: d.rows.map((r) => ({ ...r, [nv.id]: isMissing(src, r[sourceId]) ? null : code.get(String(r[sourceId])) ?? null })) };
}

export function sortCases(ds: Dataset, keys: { id: string; dir: 'asc' | 'desc' }[]): Dataset {
  const rows = ds.rows.map((r, i) => ({ r, i }));
  rows.sort((A, B) => {
    for (const k of keys) {
      const a = A.r[k.id], b = B.r[k.id];
      if (a === b) continue;
      if (a === null) return k.dir === 'asc' ? -1 : 1; // missing di atas (seperti SPSS)
      if (b === null) return k.dir === 'asc' ? 1 : -1;
      const c = typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b));
      if (c !== 0) return k.dir === 'asc' ? c : -c;
    }
    return A.i - B.i;
  });
  return { ...ds, rows: rows.map((x) => x.r) };
}

export type SelectMode =
  | { kind: 'all' }
  | { kind: 'if'; condition: string }
  | { kind: 'random'; percent?: number; exactly?: { n: number; from: number } }
  | { kind: 'range'; first: number; last: number };

export function selectCases(ds: Dataset, mode: SelectMode, output: 'filter' | 'delete', seed = Date.now()): { ds: Dataset; selected: number } {
  if (mode.kind === 'all') return { ds: { ...ds, filterVar: null }, selected: ds.rows.length };
  let sel: boolean[];
  if (mode.kind === 'if') {
    const ast = parse(mode.condition);
    sel = ds.rows.map((r, i) => {
      const look = rowLookup(ds, r);
      const v = evaluate(ast, (n) => (n === '$casenum' ? i + 1 : look(n)));
      return typeof v === 'number' && v !== 0;
    });
  } else if (mode.kind === 'range') {
    sel = ds.rows.map((_, i) => i + 1 >= mode.first && i + 1 <= mode.last);
  } else {
    let s = seed % 2147483647; if (s <= 0) s += 2147483646;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    if (mode.exactly) {
      const pool = Array.from({ length: Math.min(mode.exactly.from, ds.rows.length) }, (_, i) => i);
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      const chosen = new Set(pool.slice(0, mode.exactly.n));
      sel = ds.rows.map((_, i) => chosen.has(i));
    } else sel = ds.rows.map(() => rnd() * 100 < (mode.percent ?? 50));
  }
  const selected = sel.filter(Boolean).length;
  if (output === 'delete') return { ds: { ...ds, rows: ds.rows.filter((_, i) => sel[i]), filterVar: null }, selected };
  let d = ds;
  let fv = varByName(d, 'filter_$');
  if (!fv) {
    fv = makeVariable('filter_$', { label: mode.kind === 'if' ? `${mode.condition} (FILTER)` : 'Filter', decimals: 0, measure: 'nominal', values: [{ value: 0, label: 'Not Selected' }, { value: 1, label: 'Selected' }] });
    d = insertVariable(d, d.variables.length, fv);
  }
  const fid = fv.id;
  return { ds: { ...d, rows: d.rows.map((r, i) => ({ ...r, [fid]: sel[i] ? 1 : 0 })), filterVar: fid }, selected };
}

export function identifyDuplicates(ds: Dataset, keyIds: string[], indicatorName = 'PrimaryLast'): { ds: Dataset; duplicates: number } {
  const last = new Map<string, number>();
  ds.rows.forEach((r, i) => last.set(keyIds.map((k) => String(r[k])).join('\u0001'), i));
  let d = ds;
  let iv = varByName(d, indicatorName);
  if (!iv) {
    iv = makeVariable(indicatorName, { label: 'Indicator of each last matching case as Primary', decimals: 0, measure: 'nominal', values: [{ value: 0, label: 'Duplicate Case' }, { value: 1, label: 'Primary Case' }] });
    d = insertVariable(d, d.variables.length, iv);
  }
  let duplicates = 0;
  const id = iv.id;
  const rows = d.rows.map((r, i) => {
    const key = keyIds.map((k) => String(r[k])).join('\u0001');
    const primary = last.get(key) === i ? 1 : 0;
    if (!primary) duplicates++;
    return { ...r, [id]: primary };
  });
  return { ds: { ...d, rows }, duplicates };
}

/** Merge Files → Add Cases (cocokkan nama variabel). */
export function mergeAddCases(ds: Dataset, other: Dataset): Dataset {
  let d = ds;
  for (const ov of other.variables) if (!varByName(d, ov.name)) d = insertVariable(d, d.variables.length, { ...ov, id: uid('v') });
  const newRows = other.rows.map((r) => {
    const o: Row = {};
    for (const v of d.variables) {
      const ov = varByName(other, v.name);
      o[v.id] = ov ? r[ov.id] ?? null : null;
    }
    return o;
  });
  return { ...d, rows: [...d.rows, ...newRows] };
}

/** Merge Files → Add Variables (berdasarkan variabel kunci, atau urutan kasus bila kunci kosong). */
export function mergeAddVariables(ds: Dataset, other: Dataset, keyName?: string): Dataset {
  let d = ds;
  const added: { ov: Variable; nv: Variable }[] = [];
  for (const ov of other.variables) {
    if (keyName && ov.name.toLowerCase() === keyName.toLowerCase()) continue;
    if (varByName(d, ov.name)) continue;
    const nv = { ...ov, id: uid('v') };
    d = insertVariable(d, d.variables.length, nv);
    added.push({ ov, nv });
  }
  const kd = keyName ? varByName(d, keyName) : undefined;
  const ko = keyName ? varByName(other, keyName) : undefined;
  if (keyName && (!kd || !ko)) throw new Error(`Variabel kunci "${keyName}" harus ada di kedua dataset.`);
  const index = new Map<string, Row>();
  if (ko) other.rows.forEach((r) => index.set(String(r[ko.id]), r));
  return {
    ...d,
    rows: d.rows.map((r, i) => {
      const src = kd ? index.get(String(r[kd.id])) : other.rows[i];
      if (!src) return r;
      const o = { ...r };
      added.forEach(({ ov, nv }) => (o[nv.id] = src[ov.id] ?? null));
      return o;
    }),
  };
}

export function findNext(ds: Dataset, varId: string, query: string, fromRow: number, opts: { matchCase?: boolean; whole?: boolean }, labelOf: (c: Cell) => string): number {
  const q = opts.matchCase ? query : query.toLowerCase();
  for (let k = 1; k <= ds.rows.length; k++) {
    const i = (fromRow + k) % ds.rows.length;
    const c = ds.rows[i][varId];
    if (c === null) continue;
    const cand = [String(c), labelOf(c)].map((s) => (opts.matchCase ? s : s.toLowerCase()));
    if (cand.some((s) => (opts.whole ? s === q : s.includes(q)))) return i;
  }
  return -1;
}

export function replaceAll(ds: Dataset, varId: string, query: string, repl: Cell, whole = true): { ds: Dataset; count: number } {
  let count = 0;
  const rows = ds.rows.map((r) => {
    const c = r[varId];
    if (c === null) return r;
    if (whole ? String(c) === query : String(c).includes(query)) {
      count++;
      const v = whole ? repl : (String(c).replace(query, String(repl)) as Cell);
      const num = typeof v === 'string' && v !== '' && Number.isFinite(Number(v)) && typeof c === 'number' ? Number(v) : v;
      return { ...r, [varId]: num };
    }
    return r;
  });
  return { ds: { ...ds, rows }, count };
}
