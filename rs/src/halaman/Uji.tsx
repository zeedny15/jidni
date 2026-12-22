import { useEffect, useMemo, useState } from 'react';
import { muatAwal } from '../set/daftar';
import { Panggung } from '../three/Panggung';
import { susunGaris, type Garis, type Param } from '../three/inti';
import { buatAdegan } from '../three/keadaan';
/** Hanya untuk pengembangan: memotret satu set dengan parameter tertentu. */
interface Foto { set: string; p?: Param; kam?: string | { p: [number, number, number]; k: [number, number, number]; f?: number }; label?: string[]; t?: number }
function Isi({ f, g }: { f: Foto; g: Garis }) {
  const toko = useMemo(() => buatAdegan(g, { t: f.t ?? 2 }), [f, g]);
  return <div style={{ position: 'fixed', inset: 0, zIndex: 100 }}><Panggung toko={toko} deskripsi="uji" /></div>;
}
export default function Uji() {
  const [x, atur] = useState<{ f: Foto; g: Garis; n: number } | null>(null);
  useEffect(() => { let n = 0; (window as unknown as { __foto: (f: Foto) => Promise<void> }).__foto = async (f) => { const a = await muatAwal([f.set]), p = { ...a(f.set), ...f.p }; atur({ f, n: ++n, g: susunGaris([{ set: f.set, p, dari: p, kam: f.kam ?? '', label: f.label ?? [], fase: 0, dur: 60, trans: 0.01, teks: { judul: '', teks: '' } }], a) }); }; }, []);
  return x && <Isi key={x.n} f={x.f} g={x.g} />;
}
