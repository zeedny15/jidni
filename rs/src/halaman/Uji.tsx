import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { siapkanTekstur } from '../three/pemuat';
import { buatSet, muatAwal } from '../set/daftar';
import { ADEGAN, ceritaFis } from '../naskah/fisiologi';
import { cerita, teks } from '../naskah/alat';
import { PASANGAN, banding } from '../naskah/bandingkan';
import { cariPotongan, semuaSoal } from '../lib/kuis';
import { indeks } from '../lib/isi';
import type { SetAdegan } from '../three/inti';
import { Panggung } from '../three/Panggung';
import { susunGaris, type Garis, type Param } from '../three/inti';
import { buatAdegan } from '../three/keadaan';
/** Hanya untuk pengembangan: memotret satu set dengan parameter tertentu. */
interface Foto { set: string; p?: Param; kam?: string | { p: [number, number, number]; k: [number, number, number]; f?: number }; label?: string[]; t?: number }
function Isi({ f, g }: { f: Foto; g: Garis }) {
  const toko = useMemo(() => buatAdegan(g, { t: f.t ?? 2 }), [f, g]);
  return <div style={{ position: 'fixed', inset: 0, zIndex: 100 }}><Panggung toko={toko} deskripsi="uji" /></div>;
}
/** Memeriksa semua naskah: set, label, parameter, kamera, dan penunjuk teks harus ada. */
async function cek(id?: string[]) {
  const gl = new THREE.WebGLRenderer(); siapkanTekstur(gl); const g: string[] = [], set = new Map<string, Promise<SetAdegan>>(); let n = 0, k = 0, soalN = 0;
  const muat = (x: string) => { let p = set.get(x); if (!p) { p = buatSet(x).then(async (o) => { await o.muat(0); return o; }); set.set(x, p); } return p; };
  const ruas = async (nm: string, gr: Garis) => { for (const r of gr.ruas) { n++; if (r.dur < 100) k += r.dur; const s = await muat(r.set), w = `${nm}/${r.i} ${r.set}`; if (typeof r.kam === 'string' && r.kam && !s.kamera[r.kam]) g.push(`${w}: kamera ${r.kam}`); for (const l of r.label) if (!s.jangkar[l]) g.push(`${w}: label ${l}`); for (const x of Object.keys({ ...r.dari, ...r.p })) if (!(x in s.awal)) g.push(`${w}: param ${x}`); if (!r.teks.teks) g.push(`${w}: teks kosong`); } };
  if (!id || id.includes('fisiologi')) for (const a of ADEGAN) { try { const c = await ceritaFis(a.no); await ruas(`fis${a.no}`, c.utama); for (let i = 0; i < c.coba.length; i++) await ruas(`fis${a.no}/coba${i}`, c.coba[i]); } catch (e) { g.push(`fis${a.no}: ${(e as Error).message}`); } }
  for (const d of (id ?? indeks.penyakit.map((x) => x.id)).filter((x) => !['fisiologi', 'bandingkan', 'kuis'].includes(x))) { try { const c = await cerita(d), t = c.isi.tab; if (c.klip.length !== t.obat.baris.length) g.push(`${d}: ${c.klip.length} klip untuk ${t.obat.baris.length} obat`);
    const pakai = new Set(c.naskah.sakit.flatMap((x) => x.t!.split('+'))); t.patofisiologi.langkah.forEach((l) => { if (!pakai.has(`L${l.no}`)) g.push(`${d}: langkah L${l.no} tidak dianimasikan`); });
    await ruas(`${d}/utama`, c.utama); for (let i = 0; i < c.klip.length; i++) await ruas(`${d}/obat${i}`, c.klip[i]); } catch (e) { g.push(`${d}: ${(e as Error).message}`); } }
  if (!id || id.includes('bandingkan')) for (const p of PASANGAN) { try { const b = await banding(p.id); for (const t of b.tampilan) { await ruas(`banding ${p.id}/${t.nama}/kiri`, t.kiri); await ruas(`banding ${p.id}/${t.nama}/kanan`, t.kanan); if (Math.abs(t.kiri.total - t.kanan.total) > 1e-6) g.push(`banding ${p.id}/${t.nama}: panjang dua sisi berbeda`); } b.baris.forEach((r) => { if (!r.kiri.teks || !r.kanan.teks || !r.kiri.src || !r.kanan.src) g.push(`banding ${p.id}: baris ${r.hal} kosong`); }); } catch (e) { g.push(`banding ${p.id}: ${(e as Error).message}`); } }
  if (!id || id.includes('kuis')) { const semua = await semuaSoal(); for (const x of indeks.penyakit) { const c = await cerita(x.id), soal = semua[x.id] ?? []; if (soal.length !== 5) g.push(`kuis ${x.id}: ${soal.length} soal`); soal.forEach((q, i) => { soalN++; if (q.o.length !== 4 || new Set(q.o).size !== 4) g.push(`kuis ${x.id}/${i}: pilihan`); if (!cariPotongan(c, q.p)) g.push(`kuis ${x.id}/${i}: potongan ${q.p}`); for (const r of q.r.split('+')) { try { const t = teks(r, c.isi, []); if (!t.teks || !t.src) g.push(`kuis ${x.id}/${i}: penjelasan ${r} kosong`); } catch (e) { g.push(`kuis ${x.id}/${i}: ${r} ${(e as Error).message}`); } } }); } }
  gl.dispose(); return { soal: soalN, bidikan: n, menit: Math.round(k / 60), galat: g };
}
export default function Uji() {
  useEffect(() => { (window as unknown as { __cek: typeof cek }).__cek = cek; }, []);
  const [x, atur] = useState<{ f: Foto; g: Garis; n: number } | null>(null);
  useEffect(() => { let n = 0; (window as unknown as { __foto: (f: Foto) => Promise<void> }).__foto = async (f) => { const a = await muatAwal([f.set]), p = { ...a(f.set), ...f.p }; atur({ f, n: ++n, g: susunGaris([{ set: f.set, p, dari: p, kam: f.kam ?? '', label: f.label ?? [], fase: 0, dur: 60, trans: 0.01, teks: { judul: '', teks: '' } }], a) }); }; }, []);
  return x && <Isi key={x.n} f={x.f} g={x.g} />;
}
