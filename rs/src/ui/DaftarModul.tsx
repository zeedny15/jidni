import { indeks } from '../lib/isi';
import { taut } from '../lib/rute';
import { useProgres } from '../lib/simpan';
/** 20 penyakit per modul, dengan gambar dari adegan 3D-nya. */
export function DaftarModul({ tingkat: H = 'h2' }: { tingkat?: 'h2' | 'h3' }) {
  const tab = useProgres((s) => s.tab), kuis = useProgres((s) => s.kuis);
  return <>{indeks.modul.map((m) => <section className="modul" key={m.no}><div><H>{m.judul}</H></div>
    <ul className="daftar-p">{indeks.penyakit.filter((p) => p.modul === m.no).map((p) => { const n = tab[p.id]?.length ?? 0, k = kuis[p.id]; return <li key={p.id}><a className="kartu-p kaca" href={taut(`penyakit/${p.id}`)}><img src={`./gambar/${p.id}-1.webp`} alt="" loading="lazy" width={720} height={450} /><div><b>{p.nama}</b><span>SKDI {p.skdi}</span>{n > 0 && <span className="sudah">{n} dari 6 bagian dibuka{k ? `, kuis ${k.benar}/${k.dari}` : ''}</span>}</div></a></li>; })}</ul></section>)}</>;
}
