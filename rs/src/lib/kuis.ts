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
/** Cari potongan: 'O2' klip obat ke-2, selain itu bidikan fase sakit yang membawa teks itu. */
export function cariPotongan(c: Cerita, p: string): { obat: number } | { a: number; b: number } | null {
  if (p[0] === 'O') { const i = +p.slice(1); return c.klip[i] ? { obat: i } : null; }
  const cocok = (t?: string) => !!t?.split('+').some((x) => x === p || x.startsWith(p + '.')), s = c.naskah.sakit, i = s.findIndex((n) => cocok(n.t)); if (i < 0) return null; let j = i; while (cocok(s[j + 1]?.t)) j++; const n0 = c.naskah.normal.length; return { a: n0 + i, b: n0 + j };
}
export function putarPotongan(toko: TokoAdegan, c: Cerita, p: string) {
  const q = cariPotongan(c, p); if (!q) return; if ('obat' in q) { toko.aksi.ganti(c.klip[q.obat]); return; }
  if (toko.getState().garis !== c.utama) toko.setState({ garis: c.utama, t: 0, ruas: 0, main: false, henti: null, bebas: false, ubah: {} }); toko.aksi.klip(q.a, q.b);
}
