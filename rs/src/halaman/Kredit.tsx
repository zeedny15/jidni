import { useEffect } from 'react';
import kredit from '../content/kredit.json';
import { indeks } from '../lib/isi';
interface Aset { nama: string; url: string; pembuat: string; atribusi?: string; lisensi: { nama: string; url: string }; dipakai: string; ubah?: string; rinci?: string[][] }
const K = kredit as unknown as { model: Aset[]; lain: Aset[]; ilustrasi: string };
const Luar = ({ u, t }: { u: string; t: string }) => <a href={u} target="_blank" rel="noreferrer">{t}</a>;
const Kartu = ({ a }: { a: Aset }) => (
  <article className="kredit-aset"><h3><Luar u={a.url} t={a.nama} /></h3>
    <dl><div><dt>Pembuat</dt><dd>{a.pembuat}</dd></div><div><dt>Lisensi</dt><dd><Luar u={a.lisensi.url} t={a.lisensi.nama} /></dd></div><div><dt>Dipakai untuk</dt><dd>{a.dipakai}</dd></div>{a.ubah && <div><dt>Perubahan</dt><dd>{a.ubah}</dd></div>}{a.atribusi && <div><dt>Atribusi</dt><dd>{a.atribusi}</dd></div>}</dl>
    {a.rinci && <details><summary>Model yang dipakai ({a.rinci.length})</summary><ul className="butir">{a.rinci.map(([n, u]) => <li key={n}><Luar u={u} t={n} /></li>)}</ul></details>}</article>
);
export default function HalamanKredit() {
  useEffect(() => { document.title = 'Kredit · JIDNI RS'; return () => { document.title = 'JIDNI RS'; }; }, []);
  return (
    <div className="bagian kredit">
      <header><h1>Kredit</h1><p>Bentuk organ di situs ini berasal dari model anatomi asli. Terima kasih kepada para pembuatnya.</p></header>
      <section><h2>Model anatomi</h2><div className="kredit-daftar">{K.model.map((a) => <Kartu key={a.nama} a={a} />)}</div></section>
      <section><h2>Ilustrasi</h2><p>{K.ilustrasi}</p></section>
      <section><h2>Isi medis</h2><p>Semua penjelasan, dosis, dan penjelasan kuis diambil dari lima PDF JIDNI RS. Nomor halamannya tertulis di samping tiap teks. Pertanyaan kuis dan pilihan jawabannya disusun dari isi PDF yang sama. Gambar di dalam PDF tidak dipakai.</p><ul className="butir"><li>JIDNI RS 0, Fisiologi Pernapasan</li>{indeks.modul.map((m) => <li key={m.no}>JIDNI RS {m.no}, {m.judul}</li>)}</ul></section>
      <section><h2>Huruf, cahaya, dan mesin 3D</h2><div className="kredit-daftar">{K.lain.map((a) => <Kartu key={a.nama} a={a} />)}</div></section>
    </div>
  );
}
