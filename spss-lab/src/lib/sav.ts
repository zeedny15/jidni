// Pembaca file IBM SPSS .sav (format sistem, tanpa kompresi atau kompresi bytecode).
// Cukup untuk membuka stroke_valid.sav / diabetes_cost.sav dari folder Samples SPSS.
import { Cell, Dataset, Measure, Variable, makeVar } from '../data/types';

interface RawVar { type: number; name: Uint8Array; label?: Uint8Array; missing: number[]; printDec: number; printW: number; index: number }

export function readSav(buf: ArrayBuffer, fileName: string): Dataset {
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);
  const magic = String.fromCharCode(...u8.slice(0, 4));
  if (magic !== '$FL2' && magic !== '$FL3') throw new Error('Bukan file SPSS .sav yang valid.');
  let le = true;
  const layout = dv.getInt32(64, true);
  if (layout !== 2 && layout !== 3) le = false;
  let pos = 0;
  const i32 = () => { const v = dv.getInt32(pos, le); pos += 4; return v; };
  const f64 = () => { const v = dv.getFloat64(pos, le); pos += 8; return v; };
  const bytes = (n: number) => { const b = u8.slice(pos, pos + n); pos += n; return b; };
  pos = 64;
  i32(); // layout
  const caseSize = i32();
  const compression = i32();
  i32(); // weight index
  const ncases = i32();
  const bias = f64();
  pos = 176;
  if (compression === 2) throw new Error('File .zsav (kompresi zlib) belum didukung. Di SPSS simpan ulang dengan File → Save As → tanpa kompresi, atau ekspor ke CSV.');

  const raw: RawVar[] = [];
  const valueLabels: { vals: Uint8Array[]; labels: Uint8Array[]; vars: number[] }[] = [];
  let longNames = '';
  let encoding = 'windows-1252';
  let display: number[] = [];
  let sysmis = -Number.MAX_VALUE;
  let slot = 0;
  for (;;) {
    const rt = i32();
    if (rt === 2) {
      const type = i32(); const hasLabel = i32(); const nMiss = i32(); const print = i32(); i32();
      const name = bytes(8);
      slot++;
      let label: Uint8Array | undefined;
      if (hasLabel) { const len = i32(); label = bytes(len); pos += (4 - (len % 4)) % 4; }
      const missing: number[] = [];
      for (let k = 0; k < Math.abs(nMiss); k++) missing.push(f64());
      if (type !== -1) raw.push({ type, name, label, missing: nMiss > 0 && type === 0 ? missing : [], printDec: print & 0xff, printW: (print >> 8) & 0xff, index: slot });
    } else if (rt === 3) {
      const cnt = i32();
      const vals: Uint8Array[] = [], labels: Uint8Array[] = [];
      for (let k = 0; k < cnt; k++) {
        vals.push(bytes(8));
        const len = u8[pos]; pos += 1;
        labels.push(bytes(len));
        pos += (8 - ((len + 1) % 8)) % 8;
      }
      if (i32() !== 4) throw new Error('Struktur value label tidak dikenali.');
      const n = i32();
      const vars: number[] = [];
      for (let k = 0; k < n; k++) vars.push(i32());
      valueLabels.push({ vals, labels, vars });
    } else if (rt === 6) {
      const n = i32(); pos += n * 80;
    } else if (rt === 7) {
      const sub = i32(), size = i32(), count = i32();
      const start = pos;
      if (sub === 13) longNames = new TextDecoder('latin1').decode(u8.slice(pos, pos + size * count));
      else if (sub === 20) encoding = new TextDecoder('latin1').decode(u8.slice(pos, pos + size * count)).trim();
      else if (sub === 4) { sysmis = dv.getFloat64(pos, le); }
      else if (sub === 11) { display = []; for (let k = 0; k < count; k++) display.push(dv.getInt32(pos + 4 * k, le)); }
      pos = start + size * count;
    } else if (rt === 999) {
      i32();
      break;
    } else throw new Error(`Record type ${rt} tidak dikenali (file rusak atau format baru).`);
  }
  let dec: TextDecoder;
  try { dec = new TextDecoder(/utf-?8/i.test(encoding) ? 'utf-8' : encoding.toLowerCase()); } catch { dec = new TextDecoder('windows-1252'); }
  const str = (b?: Uint8Array) => (b ? dec.decode(b).replace(/\0/g, '').trimEnd() : '');
  const longMap = new Map<string, string>();
  longNames.split('\t').forEach((kv) => { const [k, v] = kv.split('='); if (k && v) longMap.set(k.trim().toUpperCase(), v.trim()); });
  const disp = display.length >= raw.length * 3 ? 3 : display.length >= raw.length * 2 ? 2 : 0;

  const vars: Variable[] = raw.map((r, k) => {
    const short = str(r.name).trim();
    const meas = disp ? display[k * disp] : 0;
    const measure: Measure = meas === 1 ? 'nominal' : meas === 2 ? 'ordinal' : meas === 3 ? 'scale' : r.type > 0 ? 'nominal' : 'scale';
    return makeVar({
      name: longMap.get(short.toUpperCase()) ?? short.toLowerCase(),
      type: r.type === 0 ? 'numeric' : 'string', width: r.type === 0 ? r.printW || 8 : r.type, decimals: r.type === 0 ? r.printDec : 0,
      label: str(r.label), missing: r.missing, measure, align: r.type === 0 ? 'right' : 'left', columns: Math.max(6, Math.min(14, r.printW || 8)),
    });
  });
  const bySlot = new Map(raw.map((r, k) => [r.index, k]));
  for (const vl of valueLabels) for (const s of vl.vars) {
    const k = bySlot.get(s);
    if (k === undefined) continue;
    const v = vars[k];
    vl.vals.forEach((b, j) => {
      const key = v.type === 'numeric' ? String(new DataView(b.buffer, b.byteOffset, 8).getFloat64(0, le)) : str(b).trim();
      v.values[key] = str(vl.labels[j]);
    });
  }

  // ------------- data
  const slotsPer = raw.map((r) => (r.type === 0 ? 1 : Math.ceil(r.type / 8)));
  const rows: Cell[][] = [];
  const cmds: number[] = [];
  let ci = 8;
  const nextVal = (): { kind: 'num'; v: number | null } | { kind: 'raw'; b: Uint8Array } | { kind: 'spaces' } | null => {
    if (compression === 0) {
      if (pos + 8 > u8.length) return null;
      return { kind: 'raw', b: bytes(8) };
    }
    for (;;) {
      if (ci >= 8) { if (pos + 8 > u8.length) return null; cmds.length = 0; for (let k = 0; k < 8; k++) cmds.push(u8[pos + k]); pos += 8; ci = 0; }
      const c = cmds[ci++];
      if (c === 0) continue;
      if (c === 252) return null;
      if (c === 253) return { kind: 'raw', b: bytes(8) };
      if (c === 254) return { kind: 'spaces' };
      if (c === 255) return { kind: 'num', v: null };
      return { kind: 'num', v: c - bias };
    }
  };
  const total = ncases >= 0 ? ncases : Infinity;
  outer: while (rows.length < total) {
    const row: Cell[] = [];
    for (let k = 0; k < raw.length; k++) {
      if (raw[k].type === 0) {
        const x = nextVal();
        if (!x) break outer;
        if (x.kind === 'num') row.push(x.v);
        else if (x.kind === 'raw') { const v = new DataView(x.b.buffer, x.b.byteOffset, 8).getFloat64(0, le); row.push(v === sysmis || v <= -1.7976931348623157e308 ? null : v); }
        else row.push(null);
      } else {
        let s = '';
        for (let q = 0; q < slotsPer[k]; q++) {
          const x = nextVal();
          if (!x) break outer;
          if (x.kind === 'raw') s += dec.decode(x.b); else if (x.kind === 'spaces') s += '        ';
        }
        row.push(s.slice(0, raw[k].type).trimEnd());
      }
    }
    rows.push(row);
  }
  void caseSize;
  return { key: 'custom', fileName, simulated: false, variables: vars, rows, note: `Diimpor dari ${fileName} (${rows.length} kasus).` };
}
