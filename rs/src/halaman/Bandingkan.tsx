import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useStore } from 'zustand';
import { PASANGAN, banding, type Banding } from '../naskah/bandingkan';
import { jenisGambar, srcGambar } from '../lib/gambar';
import { ke, taut, useRute } from '../lib/rute';
import { NAMA_FASE, type Garis, type Teks } from '../three/inti';
import { buatAdegan, type TokoAdegan } from '../three/keadaan';
import { kurangiGerak, webglAda } from '../three/kualitas';
import { Panggung, type OpsiPanggung } from '../three/Panggung';
import { Asal, Kaya } from '../ui/Kaya';
import { Jalur, Kendali } from '../ui/Pemutar';

export default function HalamanBandingkan() {
  const { bagian: [, id = PASANGAN[0].id, n = '0'] } = useRute(), [b, atur] = useState<Banding | null>(null), [galat, aturGalat] = useState(false), [ulang, aturUlang] = useState(0), tampil = Math.min(Math.max(0, +n || 0), (b?.tampilan.length ?? 1) - 1);
  useEffect(() => { let h = true; atur(null); aturGalat(false); banding(id).then((x) => { if (h) atur(x); }).catch((e: unknown) => { console.error(e); if (h) aturGalat(true); }); return () => { h = false; }; }, [id, ulang]);
  return (
    <div className="bagian banding-hal">
      <header><h1>Bandingkan</h1><p>Dua penyakit yang mirip, dilihat dari sudut yang sama. Putar satu sisi, sisi lainnya ikut berputar.</p></header>
      <nav className="banding-pilih" aria-label="Pasangan penyakit">{PASANGAN.map((p) => <a key={p.id} href={taut(`bandingkan/${p.id}`)} aria-current={p.id === id ? 'page' : undefined}>{p.kiri.nama} <span>dan</span> {p.kanan.nama}</a>)}</nav>
      {galat ? <p className="baris-tbl" role="alert"><span>Perbandingan ini gagal dimuat.</span><button className="tbl" onClick={() => aturUlang(ulang + 1)}>Coba lagi</button></p> : !b ? <p role="status">Memuat…</p> : <Isi key={b.p.id} b={b} tampil={tampil} />}
    </div>
  );
}

function Isi({ b, tampil }: { b: Banding; tampil: number }) {
  const v = b.tampilan[tampil], kiri = useMemo(() => buatAdegan(v.kiri), [b]), kanan = useMemo(() => buatAdegan(v.kanan), [b]), tiga = webglAda(); // eslint-disable-line react-hooks/exhaustive-deps
  const kunci = useRef<{ p: THREE.Vector3; k: THREE.Vector3; oleh: string } | null>(null); if (!kunci.current) kunci.current = { p: new THREE.Vector3(), k: new THREE.Vector3(), oleh: '' };
  // sisi kiri memegang waktu; sisi kanan mengikuti, dan keduanya menunggu sampai sama-sama siap
  useEffect(() => {
    let mau = false; const a = kiri.subscribe((s, l) => {
      if (s.main && !kanan.getState().siap && kanan.getState().garis === pasang.current.kanan) { mau = true; kiri.setState({ main: false }); return; }
      if (s.t !== l.t) kanan.aksi.ke(Math.min(s.t, kanan.getState().garis.total)); if (s.laju !== l.laju) kanan.setState({ laju: s.laju });
      if (s.label !== l.label || s.tembus !== l.tembus || s.potong !== l.potong) kanan.setState({ label: s.label, tembus: s.tembus, potong: s.potong }); if (s.sembunyi !== l.sembunyi) kanan.setState({ sembunyi: s.sembunyi });
      if (s.resetKe !== l.resetKe) { kunci.current!.oleh = ''; kanan.aksi.kamera(); }
    });
    const c = kanan.subscribe((s, l) => { if (s.siap && !l.siap && mau) { mau = false; kiri.setState({ main: true }); } }); return () => { a(); c(); };
  }, [kiri, kanan]);
  const pasang = useRef(v);
  useEffect(() => { pasang.current = v; kunci.current!.oleh = ''; const awal = { t: 0.01, ruas: 0, henti: null, bebas: false, ubah: {}, main: false }; if (kanan.getState().garis !== v.kanan) kanan.setState({ garis: v.kanan, siap: false, ...awal }); if (kiri.getState().garis !== v.kiri) kiri.setState({ garis: v.kiri, siap: false, ...awal }); kiri.aksi.fase(1); if (kurangiGerak()) kiri.aksi.akhirFase(1); }, [v, kiri, kanan]);
  useEffect(() => { document.title = `${b.p.kiri.nama} dan ${b.p.kanan.nama} · JIDNI RS`; if (import.meta.env.DEV) (window as unknown as { __toko: TokoAdegan }).__toko = kiri; return () => { document.title = 'JIDNI RS'; }; }, [b, kiri]);
  const opsi = useMemo(() => { const buat = (nama: string, lain: TokoAdegan): OpsiPanggung => { const p = new THREE.Vector3(), k = new THREE.Vector3(); return { nama, kunciKamera: kunci, tiap: () => { const q = kunci.current!; if (q.oleh !== nama || (p.distanceToSquared(q.p) < 1e-9 && k.distanceToSquared(q.k) < 1e-9)) return; p.copy(q.p); k.copy(q.k); lain.segarkan?.(); } }; }; return { kiri: buat('kiri', kanan), kanan: buat('kanan', kiri) }; }, [kiri, kanan]);
  return (
    <>
      <div className="banding-tanya"><h2>{b.p.tanya}</h2>{b.tampilan.length > 1 && <div className="pilihan" role="group" aria-label="Bagian yang dilihat">{b.tampilan.map((t, i) => <button key={t.nama} aria-pressed={i === tampil} onClick={() => ke(`bandingkan/${b.p.id}/${i}`)}>{t.nama}</button>)}</div>}</div>
      <div className="banding">
        {([['kiri', kiri, b.p.kiri], ['kanan', kanan, b.p.kanan]] as const).map(([s, toko, p]) => <SisiBanding key={s} toko={toko} opsi={opsi[s]} nama={p.nama} id={p.id} tiga={tiga} />)}
        <div className="dok kaca banding-dok"><Jalur toko={kiri} garis={v.kiri} nama={NAMA_FASE} /><Kendali toko={kiri} /></div>
      </div>
      <div className="banding-tabel" role="table" aria-label={`Perbedaan ${b.p.kiri.nama} dan ${b.p.kanan.nama}`}>
        <div role="row" className="bt-kepala"><span role="columnheader">Yang dibandingkan</span><b role="columnheader">{b.p.kiri.nama}</b><b role="columnheader">{b.p.kanan.nama}</b></div>
        {b.baris.map((r) => <div role="row" key={r.hal}><h3 role="rowheader">{r.hal}</h3><SelBanding t={r.kiri} n={b.p.kiri.nama} /><SelBanding t={r.kanan} n={b.p.kanan.nama} /></div>)}
      </div>
    </>
  );
}
const SelBanding = ({ t, n }: { t: Teks; n: string }) => <div role="cell"><b className="bt-nama">{n}</b><p><Kaya t={t.teks} /> <Asal s={t.src} /></p></div>;

function SisiBanding({ toko, opsi, nama, id, tiga }: { toko: TokoAdegan; opsi: OpsiPanggung; nama: string; id: string; tiga: boolean }) {
  const garis: Garis = useStore(toko, (s) => s.garis), ruas = useStore(toko, (s) => s.ruas), jenis = useStore(toko, (s) => s.jenis), r = garis.ruas[Math.min(ruas, garis.ruas.length - 1)];
  return (
    <section className="sisi kaca" aria-label={nama}>
      <h3 className="sisi-nama"><a href={taut(`penyakit/${id}`)}>{nama}</a></h3>
      <div className="sisi-panggung">{tiga ? <Panggung toko={toko} opsi={opsi} deskripsi={`Animasi 3D ${nama}`} /> : <img src={srcGambar(`${id}-${r.fase}`)} alt={`Gambar ${nama}, ${NAMA_FASE[r.fase]}`} />}{(jenis || !tiga) && <span className="lencana pmt-jenis">{tiga ? jenis : jenisGambar(`${id}-${r.fase}`)}</span>}</div>
      <div className="sisi-teks" data-n={nama} aria-live="polite"><h4>{r.teks.judul}</h4><p><Kaya t={r.teks.teks} /> <Asal s={r.teks.src} /></p></div>
    </section>
  );
}
