import { useEffect, useRef, useState } from 'react';
import { indeks } from '../lib/isi';
import { srcGambar } from '../lib/gambar';
import { taut } from '../lib/rute';
import { useProgres } from '../lib/simpan';
/** Gambar kartu baru diunduh saat hampir terlihat (loading="lazy" bawaan peramban mulai terlalu dini). */
function Gambar({ src }: { src: string }) {
  const r = useRef<HTMLImageElement>(null), [ada, aturAda] = useState(false);
  useEffect(() => { const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { aturAda(true); o.disconnect(); } }, { rootMargin: '250px' }); o.observe(r.current!); return () => o.disconnect(); }, []);
  return <img ref={r} src={ada ? src : undefined} alt="" width={720} height={450} />;
}
/** 20 penyakit per modul, dengan gambar dari adegan 3D-nya. */
export function DaftarModul({ tingkat: H = 'h2' }: { tingkat?: 'h2' | 'h3' }) {
  const tab = useProgres((s) => s.tab), kuis = useProgres((s) => s.kuis);
  return <>{indeks.modul.map((m) => <section className="modul" key={m.no}><div><H>{m.judul}</H></div>
    <ul className="daftar-p">{indeks.penyakit.filter((p) => p.modul === m.no).map((p) => { const n = tab[p.id]?.length ?? 0, k = kuis[p.id]; return <li key={p.id}><a className="kartu-p kaca" href={taut(`penyakit/${p.id}`)}><Gambar src={srcGambar(`${p.id}-1`)} /><div><b>{p.nama}</b><span>SKDI {p.skdi}</span>{n > 0 && <span className="sudah">{n} dari 6 bagian dibuka{k ? `, kuis ${k.benar}/${k.dari}` : ''}</span>}</div></a></li>; })}</ul></section>)}</>;
}
