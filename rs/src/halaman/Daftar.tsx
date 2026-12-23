import { useEffect, useRef, useState } from 'react';
import { cari, kataCari, tandai, type Hasil } from '../lib/cari';
import { taut, useRute } from '../lib/rute';
import { DaftarModul } from '../ui/DaftarModul';
import { Ikon } from '../ui/Ikon';

export default function HalamanDaftar() {
  const { cari: param } = useRute(), [q, aturQ] = useState(param.get('q') ?? ''), [h, atur] = useState<Hasil[] | null>(null), [galat, aturGalat] = useState(false), kotak = useRef<HTMLInputElement>(null), ada = kataCari(q).length > 0, fokus = param.has('q');
  useEffect(() => { document.title = 'Penyakit · JIDNI RS'; return () => { document.title = 'JIDNI RS'; }; }, []);
  useEffect(() => { if (fokus) kotak.current?.focus(); }, [fokus]);
  useEffect(() => { if (!ada) { atur(null); return; } let ok = true; const j = setTimeout(() => cari(q).then((x) => { if (ok) { atur(x); aturGalat(false); } }).catch(() => { if (ok) aturGalat(true); }), 140); return () => { ok = false; clearTimeout(j); }; }, [q, ada]);
  return (
    <div className="bagian">
      <header><h1>Penyakit</h1><p>Cari nama penyakit, gejala, obat, atau dosis di semua materi.</p></header>
      <form className="cari-kotak kaca" role="search" onSubmit={(e) => e.preventDefault()}><Ikon n="cari" /><label className="sr" htmlFor="cari">Cari di semua materi</label><input id="cari" ref={kotak} type="search" autoComplete="off" enterKeyHint="search" placeholder="Misalnya mengi atau azitromisin" value={q} onChange={(e) => { aturQ(e.target.value); history.replaceState(null, '', `#/daftar${e.target.value ? `?q=${encodeURIComponent(e.target.value)}` : ''}`); }} />{q && <button type="button" className="ikon" aria-label="Hapus pencarian" onClick={() => { aturQ(''); history.replaceState(null, '', '#/daftar'); kotak.current?.focus(); }}><Ikon n="tutup" /></button>}</form>
      {ada ? <div className="hasil" aria-live="polite">
        {galat ? <p role="alert">Pencarian gagal memuat materi. Periksa sambungan, lalu ketik lagi.</p> : !h ? <p>Mencari…</p> : !h.length ? <p>Tidak ada yang cocok dengan “{q}”. Coba kata yang lebih pendek, atau nama obatnya saja.</p> : <>
          <p className="kecil">{h.length} halaman cocok</p>
          {h.map((x) => <section key={x.rute}><h2><a href={taut(x.rute)}>{x.nama}</a></h2>{x.cocok.length > 0 && <ul>{x.cocok.slice(0, 4).map((c, i) => <li key={i}><a href={taut(c.rute)}><b>{c.bagian}</b><span>{tandai(c.teks, q).map(([t, y], j) => (y ? <mark key={j}>{t}</mark> : t))}</span></a></li>)}</ul>}{x.cocok.length > 4 && <p className="kecil">Dan {x.cocok.length - 4} tempat lain di halaman ini</p>}</section>)}</>}
      </div> : <><p className="kecil daftar-ket">Gambar berlatar terang adalah model anatomi. Gambar berlatar gelap adalah ilustrasi, tidak sesuai skala.</p><DaftarModul /></>}
    </div>
  );
}
