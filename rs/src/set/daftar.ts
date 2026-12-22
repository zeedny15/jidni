import type { SetAdegan, Param } from '../three/inti';

/** Setiap set dimuat hanya saat dibutuhkan. */
const PEMUAT: Record<string, () => Promise<new () => SetAdegan>> = {
  dada: () => import('./dada').then((m) => m.SetDada),
  epitel: () => import('./epitel').then((m) => m.SetEpitel),
  bronkus: () => import('./bronkus').then((m) => m.SetBronkus),
  bronkiolus: () => import('./bronkus').then((m) => m.SetBronkiolus),
};
export const buatSet = async (n: string): Promise<SetAdegan> => { const f = PEMUAT[n]; if (!f) throw new Error(`Set "${n}" tidak ada`); return new (await f())(); };
export const NAMA_SET = Object.keys(PEMUAT);
const awal = new Map<string, Param>();
/** nilai awal parameter tiap set (dipakai menyusun garis waktu) */
export async function muatAwal(n: string[]) { await Promise.all([...new Set(n)].map(async (x) => { if (!awal.has(x)) { const s = await buatSet(x); awal.set(x, s.awal); } })); return (x: string) => awal.get(x)!; }
