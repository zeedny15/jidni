import type { Cerita } from '../naskah/alat';
import type { TokoAdegan } from '../three/keadaan';
/** t tanya, o pilihan (yang benar selalu urutan 0 di berkas), r penunjuk teks PDF untuk penjelasan, p potongan animasi yang menjawabnya. */
export interface Soal { t: string; o: string[]; r: string; p: string }
export const semuaSoal = () => import('../content/kuis.json').then((m) => m.default as Record<string, Soal[]>);
/** Urutan pilihan tetap sama untuk percobaan yang sama, berganti saat diulang. */
export function acakPilihan(kunci: string, n: number): number[] {
  let h = 2166136261; for (const c of kunci) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; const o = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; const j = h % (i + 1); [o[i], o[j]] = [o[j], o[i]]; } return o;
}
/** Cari potongan: 'O2' klip obat ke-2, selain itu bidikan yang membawa teks itu (fase sakit didahulukan, lalu terapi). */
export function cariPotongan(c: Cerita, p: string): { obat: number } | { a: number; b: number } | null {
  if (p[0] === 'O') { const i = +p.slice(1); return c.klip[i] ? { obat: i } : null; }
  const cocok = (t?: string) => !!t?.split('+').some((x) => x === p || x.startsWith(p + '.')), { normal, sakit, terapi } = c.naskah;
  for (const [s, n0] of [[sakit, normal.length], [terapi, normal.length + sakit.length]] as const) { const i = s.findIndex((n) => cocok(n.t)); if (i < 0) continue; let j = i; while (cocok(s[j + 1]?.t)) j++; return { a: n0 + i, b: n0 + j }; }
  return null;
}
export function putarPotongan(toko: TokoAdegan, c: Cerita, p: string) {
  const q = cariPotongan(c, p); if (!q) return; if ('obat' in q) { toko.aksi.ganti(c.klip[q.obat]); return; }
  if (toko.getState().garis !== c.utama) toko.setState({ garis: c.utama, t: 0, ruas: 0, main: false, henti: null, bebas: false, ubah: {} }); toko.aksi.klip(q.a, q.b);
}
