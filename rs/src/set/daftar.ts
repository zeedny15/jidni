import type { SetAdegan, Param } from '../three/inti';

/** Setiap set dimuat hanya saat dibutuhkan. */
const PEMUAT: Record<string, () => Promise<new () => SetAdegan>> = {
  dada: () => import('./dada').then((m) => m.SetDada),
  epitel: () => import('./epitel').then((m) => m.SetEpitel),
  alveolus: () => import('./alveolus').then((m) => m.SetAlveolus),
  membran: () => import('./membran').then((m) => m.SetMembran),
  virus: () => import('./virus').then((m) => m.SetVirus),
  reseptor: () => import('./reseptor').then((m) => m.SetReseptor),
  kanal: () => import('./reseptor').then((m) => m.SetKanal),
  enzim: () => import('./enzim').then((m) => m.SetEnzim),
  ribosom: () => import('./enzim').then((m) => m.SetRibosom),
  bakteri: () => import('./bakteri').then((m) => m.SetBakteri),
  tenggorok: () => import('./tenggorok').then((m) => m.SetTenggorok),
  jantung: () => import('./organ').then((m) => m.SetJantung),
  otak: () => import('./organ').then((m) => m.SetOtak),
  ginjal: () => import('./organ').then((m) => m.SetGinjal),
  pembuluh: () => import('./pembuluh').then((m) => m.SetPembuluh),
  henle: () => import('./pembuluh').then((m) => m.SetHenle),
  sel: () => import('./sel').then((m) => m.SetSel),
  granuloma: () => import('./sel').then((m) => m.SetGranuloma),
  kripta: () => import('./sel').then((m) => m.SetKripta),
  hb: () => import('./darah').then((m) => m.SetHb),
  eritrosit: () => import('./darah').then((m) => m.SetEritrosit),
  bronkus: () => import('./bronkus').then((m) => m.SetBronkus),
  bronkiolus: () => import('./bronkus').then((m) => m.SetBronkiolus),
};
export const buatSet = async (n: string): Promise<SetAdegan> => { const f = PEMUAT[n]; if (!f) throw new Error(`Set "${n}" tidak ada`); return new (await f())(); };
export const NAMA_SET = Object.keys(PEMUAT);
const awal = new Map<string, Param>();
/** nilai awal parameter tiap set (dipakai menyusun garis waktu) */
export async function muatAwal(n: string[]) { await Promise.all([...new Set(n)].map(async (x) => { if (!awal.has(x)) { const s = await buatSet(x); awal.set(x, s.awal); } })); return (x: string) => awal.get(x)!; }
