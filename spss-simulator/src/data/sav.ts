// Membaca & menulis berkas IBM SPSS Statistics (.sav, system file "$FL2").
// Didukung: variabel numerik & string (≤ 255 karakter), label variabel, value labels, missing values
// (diskret/range), measure/columns/alignment (ext. 11), nama panjang (ext. 13), encoding UTF-8 (ext. 20),
// kompresi bytecode, dan sysmis. Format "$FL3" (zlib) tidak didukung.
import { Cell, Dataset, MissingSpec, Row, Variable, emptyDataset, makeVariable } from './types';

const SYSMIS = -Number.MAX_VALUE;
const HIGHEST = Number.MAX_VALUE;
const LOWEST = -1.7976931348623155e308; // nextafter(-DBL_MAX, 0), seperti SPSS

// ------------------------------------------------------------------ Reader
class Reader {
  pos = 0;
  le = true;
  private dv: DataView;
  constructor(private buf: Uint8Array) { this.dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength); }
  i32() { const v = this.dv.getInt32(this.pos, this.le); this.pos += 4; return v; }
  f64() { const v = this.dv.getFloat64(this.pos, this.le); this.pos += 8; return v; }
  bytes(n: number) { const b = this.buf.subarray(this.pos, this.pos + n); this.pos += n; return b; }
  peekI32At(p: number, le: boolean) { return this.dv.getInt32(p, le); }
  get eof() { return this.pos >= this.buf.length; }
}

interface RawVar { type: number; name: string; label: string; nMiss: number; miss: number[]; print: number; segIndex: number }

export function readSav(data: ArrayBuffer | Uint8Array, fileName = 'data.sav'): Dataset {
  const buf = data instanceof Uint8Array ? data : new Uint8Array(data);
  const r = new Reader(buf);
  const magic = String.fromCharCode(...buf.subarray(0, 4));
  if (magic === '$FL3') throw new Error('Berkas .sav terkompresi ZSAV ($FL3) belum didukung. Simpan ulang dari SPSS tanpa kompresi "ZSAV".');
  if (magic !== '$FL2') throw new Error('Bukan berkas SPSS .sav yang valid.');
  // deteksi endian dari layout_code (offset 64) = 2 atau 3
  const lc = r.peekI32At(64, true);
  r.le = lc === 2 || lc === 3;
  r.pos = 4;
  r.bytes(60);
  r.i32(); // layout
  r.i32(); // nominal case size
  const compression = r.i32();
  if (compression === 2) throw new Error('Kompresi zlib belum didukung.');
  const weightIndex = r.i32();
  let ncases = r.i32();
  const bias = r.f64();
  r.bytes(9 + 8);
  const fileLabelRaw = r.bytes(64);
  r.bytes(3);

  let dec = new TextDecoder('windows-1252');
  const rawText: Uint8Array[] = [];
  const raws: RawVar[] = [];
  const valueLabelSets: { labels: { raw: Uint8Array; label: Uint8Array }[]; vars: number[] }[] = [];
  let display: number[] = [];
  let longNames = '';
  let encodingName = '';
  let charCode = 0;
  let segCount = 0;
  const docs: string[] = [];
  for (;;) {
    const rt = r.i32();
    if (rt === 2) {
      const type = r.i32();
      const hasLabel = r.i32();
      const nMiss = r.i32();
      const print = r.i32();
      r.i32();
      const nameB = r.bytes(8);
      let labelB = new Uint8Array();
      if (hasLabel) { const len = r.i32(); labelB = r.bytes(len); r.bytes((4 - (len % 4)) % 4); }
      const miss: number[] = [];
      for (let i = 0; i < Math.abs(nMiss); i++) miss.push(r.f64());
      segCount++;
      if (type === -1) continue; // segmen lanjutan string
      rawText.push(nameB, labelB);
      raws.push({ type, name: '', label: '', nMiss, miss, print, segIndex: segCount });
      (raws[raws.length - 1] as RawVar & { _n: Uint8Array; _l: Uint8Array })._n = nameB;
      (raws[raws.length - 1] as RawVar & { _n: Uint8Array; _l: Uint8Array })._l = labelB;
    } else if (rt === 3) {
      const n = r.i32();
      const labels: { raw: Uint8Array; label: Uint8Array }[] = [];
      for (let i = 0; i < n; i++) {
        const raw = r.bytes(8);
        const len = r.bytes(1)[0];
        const label = r.bytes(len);
        r.bytes((8 - ((len + 1) % 8)) % 8);
        labels.push({ raw: new Uint8Array(raw), label: new Uint8Array(label) });
      }
      const rt4 = r.i32();
      if (rt4 !== 4) throw new Error('Struktur value label rusak.');
      const nv = r.i32();
      const vars: number[] = [];
      for (let i = 0; i < nv; i++) vars.push(r.i32());
      valueLabelSets.push({ labels, vars });
    } else if (rt === 6) {
      const n = r.i32();
      for (let i = 0; i < n; i++) docs.push(new TextDecoder('latin1').decode(r.bytes(80)).trimEnd());
    } else if (rt === 7) {
      const sub = r.i32();
      const size = r.i32();
      const count = r.i32();
      const start = r.pos;
      if (sub === 3 && size === 4) {
        const ints = Array.from({ length: count }, () => r.i32());
        charCode = ints[7] ?? 0;
      } else if (sub === 11 && size === 4) {
        display = Array.from({ length: count }, () => r.i32());
      } else if (sub === 13) {
        longNames = new TextDecoder('latin1').decode(r.bytes(size * count));
      } else if (sub === 20) {
        encodingName = new TextDecoder('latin1').decode(r.bytes(size * count)).trim();
      }
      r.pos = start + size * count;
    } else if (rt === 999) {
      r.i32();
      break;
    } else throw new Error(`Record type ${rt} tidak dikenal pada posisi ${r.pos - 4}.`);
  }
  if (/utf-?8/i.test(encodingName) || charCode === 65001) dec = new TextDecoder('utf-8');
  const td = (b: Uint8Array) => dec.decode(b).replace(/\0+$/, '').trimEnd();
  const longMap = new Map<string, string>();
  dec.decode(new TextEncoder().encode('')); // no-op
  if (longNames) for (const pair of longNames.split('\t')) { const [a, b] = pair.split('='); if (a && b) longMap.set(a.trim().toUpperCase(), b.replace(/\0/g, '').trim()); }

  const vars: Variable[] = raws.map((rv) => {
    const anyRv = rv as RawVar & { _n: Uint8Array; _l: Uint8Array };
    const short = td(anyRv._n).trim();
    const name = longMap.get(short.toUpperCase()) ?? short;
    const isStr = rv.type > 0;
    const decimals = rv.print & 0xff;
    const width = (rv.print >> 8) & 0xff;
    let missing: MissingSpec = { type: 'none', values: [] };
    if (!isStr) {
      if (rv.nMiss > 0) missing = { type: 'discrete', values: rv.miss };
      else if (rv.nMiss === -2) missing = { type: 'range', values: [], low: rv.miss[0] <= LOWEST ? -Infinity : rv.miss[0], high: rv.miss[1] >= HIGHEST ? Infinity : rv.miss[1] };
      else if (rv.nMiss === -3) missing = { type: 'range+1', values: [rv.miss[2]], low: rv.miss[0] <= LOWEST ? -Infinity : rv.miss[0], high: rv.miss[1] >= HIGHEST ? Infinity : rv.miss[1] };
    }
    return makeVariable(name, { type: isStr ? 'string' : 'numeric', width: isStr ? rv.type : Math.max(1, width || 8), decimals: isStr ? 0 : decimals, label: td(anyRv._l), missing, align: isStr ? 'left' : 'right' });
  });
  // display params (3 per var: measure, columns, alignment; atau 2 tanpa columns)
  if (display.length) {
    const per = display.length / vars.length;
    vars.forEach((v, i) => {
      const m = display[i * per], col = per === 3 ? display[i * per + 1] : v.columns, al = display[i * per + (per === 3 ? 2 : 1)];
      v.measure = m === 1 ? 'nominal' : m === 2 ? 'ordinal' : m === 3 ? 'scale' : v.type === 'string' ? 'nominal' : 'scale';
      v.columns = col || v.columns;
      v.align = al === 0 ? 'left' : al === 2 ? 'center' : 'right';
    });
  }
  // value labels: indeks = nomor segmen (1-based)
  const bySeg = new Map(raws.map((rv, i) => [rv.segIndex, i]));
  const dvv = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, 8).getFloat64(0, r.le);
  for (const set of valueLabelSets) for (const seg of set.vars) {
    const vi = bySeg.get(seg);
    if (vi === undefined) continue;
    const v = vars[vi];
    v.values = set.labels.map((l) => ({ value: v.type === 'string' ? td(l.raw).trimEnd() : dvv(l.raw), label: td(l.label) }));
  }
  // data
  const segOwner: { vi: number; first: boolean; nseg: number }[] = [];
  raws.forEach((rv, vi) => { const nseg = rv.type > 0 ? Math.ceil(rv.type / 8) : 1; for (let k = 0; k < nseg; k++) segOwner.push({ vi, first: k === 0, nseg }); });
  const rows: Row[] = [];
  const nSeg = segOwner.length;
  const strBuf: Uint8Array[][] = vars.map(() => []);
  let cmd: Uint8Array | null = null, ci = 8;
  const nextCompressed = (): { kind: 'num'; v: number } | { kind: 'raw'; b: Uint8Array } | { kind: 'spaces' } | { kind: 'eof' } | { kind: 'sysmis' } => {
    for (;;) {
      if (ci >= 8) { if (r.pos + 8 > buf.length) return { kind: 'eof' }; cmd = r.bytes(8); ci = 0; }
      const c = cmd![ci++];
      if (c === 0) continue;
      if (c === 252) return { kind: 'eof' };
      if (c === 253) return { kind: 'raw', b: r.bytes(8) };
      if (c === 254) return { kind: 'spaces' };
      if (c === 255) return { kind: 'sysmis' };
      return { kind: 'num', v: c - bias };
    }
  };
  if (ncases < 0) ncases = Number.MAX_SAFE_INTEGER;
  outer: for (let cse = 0; cse < ncases; cse++) {
    const row: Row = {};
    for (let s = 0; s < nSeg; s++) {
      const o = segOwner[s];
      const v = vars[o.vi];
      if (o.first) strBuf[o.vi] = [];
      let seg: Uint8Array | null = null, num: number | null = null;
      if (compression === 1) {
        const t = nextCompressed();
        if (t.kind === 'eof') { if (s === 0) break outer; throw new Error('Data terpotong.'); }
        if (t.kind === 'num') { if (v.type === 'string') seg = new Uint8Array(8).fill(32); else num = t.v; }
        else if (t.kind === 'sysmis') num = null;
        else if (t.kind === 'spaces') seg = new Uint8Array(8).fill(32);
        else { if (v.type === 'string') seg = t.b; else num = new DataView(t.b.buffer, t.b.byteOffset, 8).getFloat64(0, r.le); }
      } else {
        if (r.pos + 8 > buf.length) { if (s === 0) break outer; throw new Error('Data terpotong.'); }
        const b = r.bytes(8);
        if (v.type === 'string') seg = b; else num = new DataView(b.buffer, b.byteOffset, 8).getFloat64(0, r.le);
      }
      if (v.type === 'string') {
        strBuf[o.vi].push(seg ?? new Uint8Array(8).fill(32));
        if (strBuf[o.vi].length === o.nseg) {
          const all = new Uint8Array(o.nseg * 8);
          strBuf[o.vi].forEach((b, k) => all.set(b, k * 8));
          const sv = dec.decode(all.subarray(0, v.width)).replace(/\0/g, '').trimEnd();
          row[v.id] = sv === '' ? '' : sv;
        }
      } else row[v.id] = num === null || num === SYSMIS || num <= -1.79e308 ? null : num;
    }
    rows.push(row);
  }
  const ds = emptyDataset(fileName.replace(/\.sav$/i, ''));
  ds.variables = vars;
  ds.rows = rows;
  ds.simulated = false;
  ds.source = `Diimpor dari ${fileName}${td(fileLabelRaw) ? ` — ${td(fileLabelRaw)}` : ''}${docs.length ? ` (${docs.length} baris dokumen)` : ''}`;
  if (weightIndex > 0) { const vi = bySeg.get(weightIndex); if (vi !== undefined) ds.weightVar = vars[vi].id; }
  return ds;
}

// ------------------------------------------------------------------ Writer
class Writer {
  private chunks: Uint8Array[] = [];
  private tmp = new DataView(new ArrayBuffer(8));
  i32(v: number) { this.tmp.setInt32(0, v, true); this.chunks.push(new Uint8Array(this.tmp.buffer.slice(0, 4))); }
  f64(v: number) { this.tmp.setFloat64(0, v, true); this.chunks.push(new Uint8Array(this.tmp.buffer.slice(0, 8))); }
  raw(b: Uint8Array) { this.chunks.push(b); }
  pad(s: string | Uint8Array, n: number, fill = 32) { const b = typeof s === 'string' ? enc(s) : s; const o = new Uint8Array(n).fill(fill); o.set(b.subarray(0, n)); this.chunks.push(o); }
  out() { const len = this.chunks.reduce((a, c) => a + c.length, 0); const o = new Uint8Array(len); let p = 0; for (const c of this.chunks) { o.set(c, p); p += c.length; } return o; }
}
const enc = (s: string) => new TextEncoder().encode(s);

function shortNames(vars: Variable[]): string[] {
  const used = new Set<string>();
  return vars.map((v, i) => {
    let base = v.name.toUpperCase().replace(/[^A-Z0-9_@#$.]/g, '').slice(0, 8) || `V${i + 1}`;
    if (!/^[A-Z@#$]/.test(base)) base = ('V' + base).slice(0, 8);
    let n = base, k = 1;
    while (used.has(n)) { const suf = String(k++); n = base.slice(0, 8 - suf.length) + suf; }
    used.add(n);
    return n;
  });
}

/** Tulis dataset ke format .sav (UTF-8; kompresi bytecode seperti default SPSS). String > 255 karakter dipotong. */
export function writeSav(ds: Dataset, compress = true): Uint8Array {
  const vars = ds.variables;
  const w = new Writer();
  const strW = (v: Variable) => {
    if (v.type === 'numeric') return 0;
    const maxLen = Math.max(1, ...ds.rows.map((r) => enc(String(r[v.id] ?? '')).length));
    return Math.min(255, Math.max(v.width || 8, maxLen));
  };
  const widths = vars.map(strW);
  const segs = widths.map((wd) => (wd ? Math.ceil(wd / 8) : 1));
  const caseSize = segs.reduce((a, b) => a + b, 0);
  const shorts = shortNames(vars);
  // header
  w.pad('$FL2', 4);
  w.pad('@(#) IBM SPSS STATISTICS — METLIT JIDNI simulator', 60);
  w.i32(2); w.i32(caseSize); w.i32(compress ? 1 : 0);
  const segIndex: number[] = [];
  let acc = 1;
  segs.forEach((s) => { segIndex.push(acc); acc += s; });
  const wi = ds.weightVar ? vars.findIndex((v) => v.id === ds.weightVar) : -1;
  w.i32(wi >= 0 ? segIndex[wi] : 0);
  w.i32(ds.rows.length);
  w.f64(100);
  const now = new Date();
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][now.getMonth()];
  w.pad(`${String(now.getDate()).padStart(2, '0')} ${mon} ${String(now.getFullYear() % 100).padStart(2, '0')}`, 9);
  w.pad(now.toTimeString().slice(0, 8), 8);
  w.pad(ds.simulated ? 'SIMULASI - METLIT JIDNI' : ds.name.slice(0, 64), 64);
  w.pad('', 3, 0);
  // variable records
  vars.forEach((v, i) => {
    const wd = widths[i];
    const lab = enc(v.label ?? '');
    const m = v.missing;
    const missVals: number[] = [];
    let nMiss = 0;
    if (!wd && m.type === 'discrete' && m.values.length) { nMiss = Math.min(3, m.values.length); missVals.push(...m.values.slice(0, 3)); }
    else if (!wd && (m.type === 'range' || m.type === 'range+1')) {
      missVals.push(Number.isFinite(m.low ?? -Infinity) ? m.low! : LOWEST, Number.isFinite(m.high ?? Infinity) ? m.high! : HIGHEST);
      nMiss = -2;
      if (m.type === 'range+1' && m.values.length) { missVals.push(m.values[0]); nMiss = -3; }
    }
    const fmt = wd ? (1 << 16) | (wd << 8) : (5 << 16) | (Math.min(40, Math.max(1, v.width || 8)) << 8) | Math.min(16, v.decimals);
    w.i32(2); w.i32(wd); w.i32(lab.length ? 1 : 0); w.i32(nMiss); w.i32(fmt); w.i32(fmt); w.pad(shorts[i], 8);
    if (lab.length) { const L = Math.min(lab.length, 255 * 4); w.i32(L); w.pad(lab.subarray(0, L), Math.ceil(L / 4) * 4); }
    missVals.forEach((x) => w.f64(x));
    for (let k = 1; k < segs[i]; k++) { w.i32(2); w.i32(-1); w.i32(0); w.i32(0); w.i32(0x011d0100); w.i32(0x011d0100); w.pad('', 8); }
  });
  // value labels
  vars.forEach((v, i) => {
    if (!v.values.length || widths[i] > 8) return;
    w.i32(3); w.i32(v.values.length);
    for (const vl of v.values) {
      if (widths[i]) w.pad(String(vl.value), 8); else w.f64(Number(vl.value));
      const lb = enc(vl.label).subarray(0, 120);
      w.raw(new Uint8Array([lb.length]));
      w.pad(lb, Math.ceil((lb.length + 1) / 8) * 8 - 1);
    }
    w.i32(4); w.i32(1); w.i32(segIndex[i]);
  });
  // documents
  if (ds.source) { w.i32(6); w.i32(1); w.pad(ds.source.replace(/[^\x20-\x7e]/g, '?').slice(0, 80), 80); }
  // ext 3: integer info
  w.i32(7); w.i32(3); w.i32(4); w.i32(8); [20, 0, 0, -1, 1, 1, 2, 65001].forEach((x) => w.i32(x));
  // ext 4: float info
  w.i32(7); w.i32(4); w.i32(8); w.i32(3); w.f64(SYSMIS); w.f64(HIGHEST); w.f64(LOWEST);
  // ext 11: display
  w.i32(7); w.i32(11); w.i32(4); w.i32(vars.length * 3);
  vars.forEach((v) => { w.i32(v.measure === 'nominal' ? 1 : v.measure === 'ordinal' ? 2 : 3); w.i32(v.columns || 8); w.i32(v.align === 'left' ? 0 : v.align === 'center' ? 2 : 1); });
  // ext 13: long names
  const ln = enc(vars.map((v, i) => `${shorts[i]}=${v.name}`).join('\t'));
  w.i32(7); w.i32(13); w.i32(1); w.i32(ln.length); w.raw(ln);
  // ext 20: encoding
  const en = enc('UTF-8');
  w.i32(7); w.i32(20); w.i32(1); w.i32(en.length); w.raw(en);
  w.i32(999); w.i32(0);
  const segBytes = (v: Variable, i: number, c: Cell): Uint8Array[] => {
    if (widths[i]) { const o = new Uint8Array(segs[i] * 8).fill(32); o.set(enc(String(c ?? '')).subarray(0, widths[i])); return Array.from({ length: segs[i] }, (_, k) => o.subarray(k * 8, k * 8 + 8)); }
    const d = new DataView(new ArrayBuffer(8));
    d.setFloat64(0, typeof c === 'number' && Number.isFinite(c) ? c : SYSMIS, true);
    return [new Uint8Array(d.buffer)];
  };
  if (!compress) {
    for (const row of ds.rows) vars.forEach((v, i) => segBytes(v, i, row[v.id]).forEach((b) => w.raw(b)));
    return w.out();
  }
  // kompresi bytecode: blok 8 kode perintah diikuti data mentah 8-byte untuk kode 253
  let cmd: number[] = [];
  let pending: Uint8Array[] = [];
  const flush = () => { while (cmd.length < 8) cmd.push(0); w.raw(new Uint8Array(cmd)); pending.forEach((b) => w.raw(b)); cmd = []; pending = []; };
  const push = (code: number, rawB?: Uint8Array) => { cmd.push(code); if (rawB) pending.push(rawB); if (cmd.length === 8) flush(); };
  for (const row of ds.rows) {
    vars.forEach((v, i) => {
      const c = row[v.id];
      if (widths[i]) { segBytes(v, i, c).forEach((b) => (b.every((x) => x === 32) ? push(254) : push(253, new Uint8Array(b)))); return; }
      if (typeof c !== 'number' || !Number.isFinite(c)) push(255);
      else if (Number.isInteger(c) && c >= -99 && c <= 151) push(c + 100);
      else push(253, segBytes(v, i, c)[0]);
    });
  }
  if (cmd.length) flush();
  return w.out();
}
