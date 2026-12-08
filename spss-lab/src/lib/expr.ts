// Evaluator ekspresi sederhana untuk Transform → Compute Variable (tanpa eval()).
type Tok = { t: 'num'; v: number } | { t: 'id'; v: string } | { t: 'op'; v: string };

const FUN: Record<string, (...a: number[]) => number> = {
  LN: Math.log, LG10: Math.log10, SQRT: Math.sqrt, ABS: Math.abs, EXP: Math.exp,
  RND: (x) => Math.round(x), TRUNC: Math.trunc,
  MEAN: (...a) => a.reduce((s, x) => s + x, 0) / a.length, SUM: (...a) => a.reduce((s, x) => s + x, 0),
  MIN: Math.min, MAX: Math.max,
};
export const FUNCTIONS = Object.keys(FUN);

function lex(s: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9.]/.test(c)) { const m = /^[0-9]*\.?[0-9]+(e[-+]?[0-9]+)?/i.exec(s.slice(i))!; out.push({ t: 'num', v: Number(m[0]) }); i += m[0].length; continue; }
    if (/[A-Za-z@#$_]/.test(c)) { const m = /^[A-Za-z@#$_][A-Za-z0-9_.@#$]*/.exec(s.slice(i))!; out.push({ t: 'id', v: m[0] }); i += m[0].length; continue; }
    if (s.startsWith('**', i)) { out.push({ t: 'op', v: '**' }); i += 2; continue; }
    if ('+-*/(),'.includes(c)) { out.push({ t: 'op', v: c }); i++; continue; }
    throw new Error(`Karakter tidak dikenal: "${c}"`);
  }
  return out;
}

export type Expr = (get: (name: string) => number | null) => number | null;

export function compile(src: string, varNames: string[]): Expr {
  const toks = lex(src);
  let p = 0;
  const lower = new Map(varNames.map((n) => [n.toLowerCase(), n]));
  const peek = () => toks[p];
  const eat = (v?: string) => { const t = toks[p++]; if (!t || (v && t.v !== v)) throw new Error(`Diharapkan "${v ?? 'ekspresi'}"`); return t; };
  const binary = (l: Expr, r: Expr, f: (a: number, b: number) => number): Expr => (g) => { const a = l(g), b = r(g); return a === null || b === null ? null : f(a, b); };
  function primary(): Expr {
    const t = peek();
    if (!t) throw new Error('Ekspresi belum lengkap');
    if (t.t === 'num') { p++; return () => t.v; }
    if (t.t === 'op' && t.v === '(') { p++; const e = add(); eat(')'); return e; }
    if (t.t === 'op' && t.v === '-') { p++; const e = power(); return (g) => { const x = e(g); return x === null ? null : -x; }; }
    if (t.t === 'id') {
      p++;
      const up = t.v.toUpperCase();
      if (peek()?.v === '(' && FUN[up]) {
        p++;
        const args: Expr[] = [add()];
        while (peek()?.v === ',') { p++; args.push(add()); }
        eat(')');
        return (g) => { const xs = args.map((a) => a(g)); if (xs.some((x) => x === null)) return null; const r = FUN[up](...(xs as number[])); return isFinite(r) ? r : null; };
      }
      const name = lower.get(t.v.toLowerCase());
      if (!name) throw new Error(`Variabel "${t.v}" tidak ada`);
      return (g) => g(name);
    }
    throw new Error(`Token tak terduga "${t.v}"`);
  }
  function power(): Expr { const b = primary(); if (peek()?.v === '**') { p++; return binary(b, power(), (x, y) => x ** y); } return b; }
  function mul(): Expr {
    let l = power();
    while (peek()?.v === '*' || peek()?.v === '/') { const op = eat().v; const r = power(); l = binary(l, r, op === '*' ? (a, b) => a * b : (a, b) => (b === 0 ? NaN : a / b)); }
    return l;
  }
  function add(): Expr {
    let l = mul();
    while (peek()?.v === '+' || peek()?.v === '-') { const op = eat().v; const r = mul(); l = binary(l, r, op === '+' ? (a, b) => a + b : (a, b) => a - b); }
    return l;
  }
  const e = add();
  if (p < toks.length) throw new Error(`Sisa ekspresi tidak terbaca: "${toks[p].v}"`);
  return (g) => { const x = e(g); return x === null || !isFinite(x) ? null : x; };
}
