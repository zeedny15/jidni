import type { Sumber } from '../three/inti';
/** Teks PDF: tanda ** menjadi tebal. Spasi yang hilang di sekitar kata tebal ditambahkan, katanya tidak diubah. */
export function Kaya({ t }: { t: string }) {
  const b = t.split('**'); return <>{b.map((x, i) => { const lalu = b[i - 1] ?? '', beda = i > 0 && x && lalu && /[\p{L}\d₂₃,.]$/u.test(lalu) && /^[\p{L}\d]/u.test(x) ? ' ' : ''; return i % 2 ? <span key={i}>{beda}<strong>{x}</strong></span> : <span key={i}>{beda}{x}</span>; })}</>;
}
export const namaSumber = (s?: Sumber) => { if (!s) return ''; const m = /RS\s*(\d)/.exec(s.pdf); return `${m ? `JIDNI RS ${m[1]}` : s.pdf}, hal. ${s.hal}`; };
export const Asal = ({ s }: { s?: Sumber }) => (s ? <small className="asal">{namaSumber(s)}</small> : null);
