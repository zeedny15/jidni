// Parser ekspresi Compute Variable / Select Cases If (subset sintaks SPSS).
// Mendukung: + - * / ** ( ), perbandingan (= ~= <> < > <= >= EQ NE LT GT LE GE),
// logika (AND OR NOT & | ~), string "..." / '...', dan fungsi SPSS umum.

import { pnorm, qnorm, pt, qt, pchisq, pchisqUpper, pf, pfUpper } from '../engine/distributions';

export type Val = number | string | null;
type Node =
  | { t: 'num'; v: number }
  | { t: 'str'; v: string }
  | { t: 'var'; name: string }
  | { t: 'un'; op: string; a: Node }
  | { t: 'bin'; op: string; a: Node; b: Node }
  | { t: 'call'; fn: string; args: Node[] };

interface Tok { k: 'num' | 'str' | 'id' | 'op' | 'lp' | 'rp' | 'comma'; v: string }

function tokenize(src: string): Tok[] {
  const toks: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      if (src[j] === 'e' || src[j] === 'E') { j++; if (src[j] === '-' || src[j] === '+') j++; while (/[0-9]/.test(src[j] ?? '')) j++; }
      toks.push({ k: 'num', v: src.slice(i, j) }); i = j; continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== c) j++;
      if (j >= src.length) throw new Error('Tanda kutip string tidak ditutup.');
      toks.push({ k: 'str', v: src.slice(i + 1, j) }); i = j + 1; continue;
    }
    if (/[A-Za-z_$@#]/.test(c)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_$@#.]/.test(src[j])) j++;
      // titik di akhir nama tidak termasuk
      let word = src.slice(i, j);
      while (word.endsWith('.')) { word = word.slice(0, -1); j--; }
      toks.push({ k: 'id', v: word }); i = j; continue;
    }
    const two = src.slice(i, i + 2);
    if (['**', '<=', '>=', '~=', '<>', '=='].includes(two)) { toks.push({ k: 'op', v: two === '==' ? '=' : two }); i += 2; continue; }
    if ('+-*/<>=&|~'.includes(c)) { toks.push({ k: 'op', v: c }); i++; continue; }
    if (c === '(') { toks.push({ k: 'lp', v: c }); i++; continue; }
    if (c === ')') { toks.push({ k: 'rp', v: c }); i++; continue; }
    if (c === ',') { toks.push({ k: 'comma', v: c }); i++; continue; }
    throw new Error(`Karakter tidak dikenal: "${c}"`);
  }
  return toks;
}

const WORD_OPS: Record<string, string> = { AND: '&', OR: '|', NOT: '~', EQ: '=', NE: '~=', LT: '<', GT: '>', LE: '<=', GE: '>=' };

export function parse(src: string): Node {
  const toks = tokenize(src).map((t) => (t.k === 'id' && WORD_OPS[t.v.toUpperCase()] ? { k: 'op' as const, v: WORD_OPS[t.v.toUpperCase()] } : t));
  let p = 0;
  const peek = () => toks[p];
  const eat = (k?: Tok['k'], v?: string) => {
    const t = toks[p];
    if (!t || (k && t.k !== k) || (v && t.v !== v)) throw new Error(`Ekspresi tidak lengkap atau salah di dekat "${t ? t.v : 'akhir'}".`);
    p++;
    return t;
  };
  const isOp = (...ops: string[]) => peek()?.k === 'op' && ops.includes(peek()!.v);
  function orE(): Node { let a = andE(); while (isOp('|')) { eat(); a = { t: 'bin', op: '|', a, b: andE() }; } return a; }
  function andE(): Node { let a = notE(); while (isOp('&')) { eat(); a = { t: 'bin', op: '&', a, b: notE() }; } return a; }
  function notE(): Node { if (isOp('~')) { eat(); return { t: 'un', op: '~', a: notE() }; } return cmpE(); }
  function cmpE(): Node {
    let a = addE();
    while (isOp('=', '~=', '<>', '<', '>', '<=', '>=')) { const op = eat().v; a = { t: 'bin', op: op === '<>' ? '~=' : op, a, b: addE() }; }
    return a;
  }
  function addE(): Node { let a = mulE(); while (isOp('+', '-')) { const op = eat().v; a = { t: 'bin', op, a, b: mulE() }; } return a; }
  function mulE(): Node { let a = unE(); while (isOp('*', '/')) { const op = eat().v; a = { t: 'bin', op, a, b: unE() }; } return a; }
  function unE(): Node { if (isOp('-', '+')) { const op = eat().v; return { t: 'un', op, a: unE() }; } return powE(); }
  function powE(): Node { const a = atom(); if (isOp('**')) { eat(); return { t: 'bin', op: '**', a, b: unE() }; } return a; }
  function atom(): Node {
    const t = peek();
    if (!t) throw new Error('Ekspresi kosong atau tidak lengkap.');
    if (t.k === 'num') { eat(); return { t: 'num', v: parseFloat(t.v) }; }
    if (t.k === 'str') { eat(); return { t: 'str', v: t.v }; }
    if (t.k === 'lp') { eat(); const e = orE(); eat('rp'); return e; }
    if (t.k === 'id') {
      eat();
      if (peek()?.k === 'lp') {
        eat();
        const args: Node[] = [];
        if (peek()?.k !== 'rp') { args.push(orE()); while (peek()?.k === 'comma') { eat(); args.push(orE()); } }
        eat('rp');
        return { t: 'call', fn: t.v.toUpperCase(), args };
      }
      return { t: 'var', name: t.v };
    }
    throw new Error(`Token tak terduga "${t.v}".`);
  }
  const node = orE();
  if (p < toks.length) throw new Error(`Sisa ekspresi tidak terbaca mulai "${toks[p].v}".`);
  return node;
}

export const FUNCTIONS = ['ABS', 'SQRT', 'LN', 'LG10', 'EXP', 'RND', 'TRUNC', 'MOD', 'MIN', 'MAX', 'MEAN', 'MEDIAN', 'SUM', 'SD', 'VARIANCE', 'CFVAR', 'NVALID', 'NMISS', 'MISSING', 'SYSMIS', 'ANY', 'RANGE', 'VALUE', 'SIN', 'COS', 'ARTAN', 'ARSIN', 'CDF.NORMAL', 'IDF.NORMAL', 'PDF.NORMAL', 'CDFNORM', 'PROBIT', 'CDF.T', 'IDF.T', 'CDF.CHISQ', 'CDF.F', 'SIG.CHISQ', 'SIG.F', 'RV.NORMAL', 'RV.UNIFORM', 'UPCASE', 'LOWER', 'LENGTH', 'CONCAT', 'SUBSTR', 'LTRIM', 'RTRIM', 'CHAR.INDEX', 'NUMBER', 'STRING'];

export function collectVars(node: Node, out = new Set<string>()): Set<string> {
  if (node.t === 'var') out.add(node.name.toLowerCase());
  else if (node.t === 'un') collectVars(node.a, out);
  else if (node.t === 'bin') { collectVars(node.a, out); collectVars(node.b, out); }
  else if (node.t === 'call') node.args.forEach((a) => collectVars(a, out));
  return out;
}

/** lookup: nama variabel (lowercase) → nilai (null = missing) */
export function evaluate(node: Node, lookup: (name: string) => Val | undefined): Val {
  const ev = (n: Node): Val => evaluate(n, lookup);
  const num = (v: Val) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  switch (node.t) {
    case 'num': return node.v;
    case 'str': return node.v;
    case 'var': {
      const v = lookup(node.name.toLowerCase());
      if (v === undefined) throw new Error(`Variabel "${node.name}" tidak ada di dataset.`);
      return v;
    }
    case 'un': {
      const a = ev(node.a);
      if (node.op === '~') return a === null ? null : a ? 0 : 1;
      const x = num(a); if (x === null) return null;
      return node.op === '-' ? -x : x;
    }
    case 'bin': {
      const a = ev(node.a), b = ev(node.b);
      if (node.op === '&') { if (a === 0 || b === 0) return 0; if (a === null || b === null) return null; return 1; }
      if (node.op === '|') { if ((a !== null && a !== 0) || (b !== null && b !== 0)) return 1; if (a === null || b === null) return null; return 0; }
      if (['=', '~=', '<', '>', '<=', '>='].includes(node.op)) {
        if (a === null || b === null) return null;
        const r = (() => {
          switch (node.op) {
            case '=': return a === b || String(a).trim() === String(b).trim();
            case '~=': return !(a === b || String(a).trim() === String(b).trim());
            case '<': return a < b; case '>': return a > b; case '<=': return a <= b; default: return a >= b;
          }
        })();
        return r ? 1 : 0;
      }
      const x = num(a), y = num(b);
      if (x === null || y === null) return null;
      switch (node.op) {
        case '+': return x + y; case '-': return x - y; case '*': return x * y;
        case '/': return y === 0 ? null : x / y;
        case '**': { const r = Math.pow(x, y); return Number.isFinite(r) ? r : null; }
      }
      return null;
    }
    case 'call': {
      const args = node.args.map(ev);
      const nums = args.map(num);
      const validNums = nums.filter((v): v is number => v !== null);
      const one = () => { if (args.length !== 1) throw new Error(`${node.fn} membutuhkan 1 argumen.`); return nums[0]; };
      switch (node.fn) {
        case 'ABS': { const x = one(); return x === null ? null : Math.abs(x); }
        case 'SQRT': { const x = one(); return x === null || x < 0 ? null : Math.sqrt(x); }
        case 'LN': { const x = one(); return x === null || x <= 0 ? null : Math.log(x); }
        case 'LG10': { const x = one(); return x === null || x <= 0 ? null : Math.log10(x); }
        case 'EXP': { const x = one(); return x === null ? null : Math.exp(x); }
        case 'TRUNC': { const x = one(); return x === null ? null : Math.trunc(x); }
        case 'RND': {
          const x = nums[0]; const m = nums[1] ?? 1;
          if (x === null || m === null) return null;
          return Math.round(x / m) * m;
        }
        case 'MOD': return nums[0] === null || nums[1] === null || nums[1] === 0 ? null : nums[0] % nums[1];
        case 'MIN': return validNums.length ? Math.min(...validNums) : null;
        case 'MAX': return validNums.length ? Math.max(...validNums) : null;
        case 'SUM': return validNums.length ? validNums.reduce((a, b) => a + b, 0) : null;
        case 'MEAN': return validNums.length ? validNums.reduce((a, b) => a + b, 0) / validNums.length : null;
        case 'NVALID': return validNums.length;
        case 'SD':
        case 'VARIANCE': {
          if (validNums.length < 2) return null;
          const m = validNums.reduce((a, b) => a + b, 0) / validNums.length;
          const v = validNums.reduce((s, x) => s + (x - m) ** 2, 0) / (validNums.length - 1);
          return node.fn === 'SD' ? Math.sqrt(v) : v;
        }
        case 'MISSING':
        case 'SYSMIS': return args[0] === null || args[0] === '' ? 1 : 0;
        case 'ANY': return args.slice(1).some((x) => x !== null && x === args[0]) ? 1 : 0;
        case 'RANGE': { const [x, lo, hi] = nums; return x === null || lo === null || hi === null ? null : x >= lo && x <= hi ? 1 : 0; }
        case 'VALUE': return args[0];
        case 'MEDIAN': { if (!validNums.length) return null; const s = [...validNums].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
        case 'CFVAR': { if (validNums.length < 2) return null; const m = validNums.reduce((a, b) => a + b, 0) / validNums.length; return Math.sqrt(validNums.reduce((s, x) => s + (x - m) ** 2, 0) / (validNums.length - 1)) / m; }
        case 'NMISS': return args.filter((a) => a === null || a === '').length;
        case 'SIN': { const x = one(); return x === null ? null : Math.sin(x); }
        case 'COS': { const x = one(); return x === null ? null : Math.cos(x); }
        case 'ARTAN': { const x = one(); return x === null ? null : Math.atan(x); }
        case 'ARSIN': { const x = one(); return x === null || Math.abs(x) > 1 ? null : Math.asin(x); }
        case 'CDF.NORMAL': { const [x, m, s] = nums; return x === null || m === null || s === null || s <= 0 ? null : pnorm((x - m) / s); }
        case 'PDF.NORMAL': { const [x, m, s] = nums; return x === null || m === null || s === null || s <= 0 ? null : Math.exp(-0.5 * ((x - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI)); }
        case 'IDF.NORMAL': { const [p, m, s] = nums; return p === null || m === null || s === null || p <= 0 || p >= 1 ? null : m + s * qnorm(p); }
        case 'CDFNORM': { const x = one(); return x === null ? null : pnorm(x); }
        case 'PROBIT': { const x = one(); return x === null || x <= 0 || x >= 1 ? null : qnorm(x); }
        case 'CDF.T': { const [x, df] = nums; return x === null || df === null || df <= 0 ? null : pt(x, df); }
        case 'IDF.T': { const [p, df] = nums; return p === null || df === null || p <= 0 || p >= 1 ? null : qt(p, df); }
        case 'CDF.CHISQ': { const [x, df] = nums; return x === null || df === null || df <= 0 ? null : x <= 0 ? 0 : pchisq(x, df); }
        case 'SIG.CHISQ': { const [x, df] = nums; return x === null || df === null || df <= 0 ? null : x <= 0 ? 1 : pchisqUpper(x, df); }
        case 'CDF.F': { const [x, a, b] = nums; return x === null || a === null || b === null ? null : x <= 0 ? 0 : pf(x, a, b); }
        case 'SIG.F': { const [x, a, b] = nums; return x === null || a === null || b === null ? null : x <= 0 ? 1 : pfUpper(x, a, b); }
        case 'RV.NORMAL': { const [m, s] = nums; if (m === null || s === null) return null; const u = 1 - Math.random(), v = Math.random(); return m + s * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
        case 'RV.UNIFORM': { const [a, b] = nums; return a === null || b === null ? null : a + (b - a) * Math.random(); }
        case 'UPCASE': return args[0] === null ? null : String(args[0]).toUpperCase();
        case 'LOWER': return args[0] === null ? null : String(args[0]).toLowerCase();
        case 'LENGTH': return args[0] === null ? null : String(args[0]).trimEnd().length;
        case 'CONCAT': return args.map((a) => (a === null ? '' : String(a))).join('');
        case 'LTRIM': return args[0] === null ? null : String(args[0]).trimStart();
        case 'RTRIM': return args[0] === null ? null : String(args[0]).trimEnd();
        case 'SUBSTR': { if (args[0] === null || nums[1] === null) return null; const s = String(args[0]); const st = nums[1] - 1; return nums[2] !== null && nums[2] !== undefined ? s.substr(st, nums[2]) : s.slice(st); }
        case 'CHAR.INDEX': return args[0] === null || args[1] === null ? null : String(args[0]).indexOf(String(args[1])) + 1;
        case 'NUMBER': { if (args[0] === null) return null; const n = Number(String(args[0]).trim().replace(',', '.')); return Number.isFinite(n) ? n : null; }
        case 'STRING': return args[0] === null ? null : String(args[0]);
      }
      throw new Error(`Fungsi ${node.fn} belum didukung. Fungsi tersedia: ${FUNCTIONS.join(', ')}.`);
    }
  }
}
