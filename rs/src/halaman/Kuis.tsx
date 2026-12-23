import { useEffect, useMemo, useRef, useState } from 'react';
import { cerita, teks, type Cerita } from '../naskah/alat';
import { indeks } from '../lib/isi';
import { acakPilihan, putarPotongan, semuaSoal, type Soal } from '../lib/kuis';
import { taut, useRute } from '../lib/rute';
import { useProgres } from '../lib/simpan';
import { useLebar } from '../lib/ukuran';
import { buatAdegan } from '../three/keadaan';
import { kurangiGerak } from '../three/kualitas';
import { Ikon } from '../ui/Ikon';
import { Asal, Kaya } from '../ui/Kaya';
import { Pemutar } from '../ui/Pemutar';

export default function HalamanKuis() {
  const { bagian: [, id = ''] } = useRute(), [d, atur] = useState<{ c: Cerita; soal: Soal[] } | null>(null), [galat, aturGalat] = useState(false), [ulang, aturUlang] = useState(0), ada = indeks.penyakit.some((p) => p.id === id);
  useEffect(() => { if (!id) return; let h = true; atur(null); aturGalat(false); Promise.all([cerita(id), semuaSoal()]).then(([c, s]) => { if (h) atur({ c, soal: s[id] }); }).catch((e: unknown) => { console.error(e); if (h) aturGalat(true); }); return () => { h = false; }; }, [id, ulang]);
  if (!id) return <DaftarKuis />;
  if (galat) return <div className="bagian"><h1>{ada ? 'Kuis ini gagal dimuat.' : 'Kuis ini tidak ada.'}</h1><p className="baris-tbl" style={{ marginTop: 16 }}>{ada && <button className="tbl" onClick={() => aturUlang(ulang + 1)}>Coba lagi</button>}<a className="tbl" href={taut('kuis')}>Semua kuis</a></p></div>;
  if (!d) return <div className="bagian" role="status">Memuat…</div>;
  return <Main key={id} c={d.c} soal={d.soal} />;
}

function DaftarKuis() {
  const { kuis, bisa, hapus } = useProgres(), benar = Object.values(kuis).reduce((a, b) => a + b.benar, 0), [yakin, aturYakin] = useState(false), ada = Object.keys(kuis).length > 0;
  return (
    <div className="bagian">
      <header><h1>Kuis</h1><p>Lima soal untuk tiap penyakit. Kalau jawabanmu salah, bagian animasi yang menjelaskannya langsung diputar.</p>{ada && <p className="kuis-jumlah"><b>{benar}</b> dari 100 soal sudah terjawab benar</p>}{!bisa && <p className="kecil">Peramban ini memblokir penyimpanan, jadi nilaimu hilang saat halaman ditutup.</p>}</header>
      {indeks.modul.map((m) => <section className="modul" key={m.no}><div><h2>{m.judul}</h2></div><ul className="kuis-daftar">{indeks.penyakit.filter((p) => p.modul === m.no).map((p) => { const n = kuis[p.id]; return <li key={p.id}><a className="kaca" href={taut(`kuis/${p.id}`)}><b>{p.nama}</b><span>{n ? `${n.benar} dari ${n.dari} benar` : 'Belum dikerjakan'}</span>{n && <i className="bilah" aria-hidden><i style={{ width: `${(n.benar / n.dari) * 100}%` }} /></i>}</a></li>; })}</ul></section>)}
      {ada && <p className="baris-tbl hapus-progres">{yakin ? <><span>Hapus semua nilai dan riwayat belajar di perangkat ini?</span><button className="tbl kecil" onClick={() => { hapus(); aturYakin(false); }}>Ya, hapus</button><button className="tbl kecil" onClick={() => aturYakin(false)}>Batal</button></> : <button className="tbl kecil" onClick={() => aturYakin(true)}>Hapus nilai dan riwayat</button>}</p>}
    </div>
  );
}

function Main({ c, soal }: { c: Cerita; soal: Soal[] }) {
  const { isi } = c, toko = useMemo(() => buatAdegan(c.utama, { label: false }), [c]), lebar = useLebar(), simpan = useProgres((s) => s.nilai);
  const [i, aturI] = useState(0), [jawab, aturJawab] = useState<(number | null)[]>(() => soal.map(() => null)), [putaran, aturPutaran] = useState(0), judul = useRef<HTMLHeadingElement>(null), hasil = useRef<HTMLDivElement>(null), pertama = useRef(true);
  const selesai = i >= soal.length, q = soal[Math.min(i, soal.length - 1)], pilih = selesai ? null : jawab[i], urut = useMemo(() => acakPilihan(`${isi.id}${i}/${putaran}`, 4), [isi.id, i, putaran]), benar = jawab.filter((x) => x === 0).length, sudah = pilih !== null;
  useEffect(() => { document.title = `Kuis ${isi.nama} · JIDNI RS`; return () => { document.title = 'JIDNI RS'; }; }, [isi.nama]);
  useEffect(() => {
    toko.setState({ garis: c.utama, t: 0, ruas: 0, main: false, henti: null, bebas: false, ubah: {}, label: selesai }); if (selesai) toko.aksi.satuFase(2); else toko.aksi.satuFase(0);
    if (pertama.current) pertama.current = false; else judul.current?.focus(); if (selesai) simpan(isi.id, jawab.filter((x) => x === 0).length, soal.length);
    // jawaban hanya dibaca saat pindah soal
  }, [i, putaran]); // eslint-disable-line react-hooks/exhaustive-deps
  const jawabkan = (n: number) => { if (sudah) return; aturJawab(jawab.map((x, k) => (k === i ? n : x))); toko.setState({ label: true }); if (n !== 0) putarPotongan(toko, c, q.p); requestAnimationFrame(() => { hasil.current?.focus({ preventScroll: true }); if (lebar <= 820) hasil.current?.scrollIntoView({ behavior: kurangiGerak() ? 'auto' : 'smooth', block: 'start' }); }); };
  const jelas = useMemo(() => q.r.split('+').map((k) => ({ k, ...teks(k, isi, []) })), [q, isi]);
  const lagi = () => { aturJawab(soal.map(() => null)); aturPutaran(putaran + 1); aturI(0); }, n = indeks.penyakit.findIndex((p) => p.id === isi.id), sesudah = indeks.penyakit[n + 1];
  return (
    <div className="hal-adegan hal-kuis">
      <Pemutar toko={toko} deskripsi={`Animasi 3D ${isi.nama}`} gambar={(f) => `./gambar/${isi.id}-${f}.webp`} tanpaDok={!sudah && !selesai} sembunyikanTeks={lebar <= 820 && !selesai} tanpaJalur />
      <aside className="panel kaca" aria-label={`Kuis ${isi.nama}`}>
        <div className="panel-kepala"><p className="remah"><a href={taut('kuis')}>Kuis</a><span>{isi.nama}</span></p><h1>Kuis {isi.nama}</h1></div>
        <ol className="kuis-titik" aria-label={`Soal ${Math.min(i + 1, soal.length)} dari ${soal.length}`}>{soal.map((_, k) => <li key={k} data-n={jawab[k] === null ? undefined : jawab[k] === 0 ? 'benar' : 'salah'} aria-current={k === i ? 'step' : undefined}>{jawab[k] === null ? k + 1 : <Ikon n={jawab[k] === 0 ? 'benar' : 'salah'} u={17} />}</li>)}</ol>
        <div className="panel-isi">
          {selesai ? <>
            <h2 ref={judul} tabIndex={-1}>{benar} dari {soal.length} benar</h2>
            <p>{benar === soal.length ? 'Semua terjawab. Kamu sudah paham sebab gejalanya dan cara kerja obatnya.' : 'Baca lagi penjelasan soal yang masih salah, lalu coba sekali lagi.'}</p>
            {benar < soal.length && <ul className="kuis-ulas">{soal.map((s, k) => (jawab[k] !== 0 ? <li key={k}><b>{s.t}</b><span>{s.o[0]}</span><button className="tbl kecil" onClick={() => putarPotongan(toko, c, s.p)}>Lihat animasinya</button></li> : null))}</ul>}
            <p className="baris-tbl"><button className="tbl utama" onClick={lagi}>Ulangi kuis</button><a className="tbl" href={taut(`penyakit/${isi.id}/patofisiologi`)}>Buka materinya</a></p>
            <nav className="lanjut" aria-label="Kuis lain"><a href={taut('kuis')}>Semua kuis</a>{sesudah && <a href={taut(`kuis/${sesudah.id}`)}>Kuis {sesudah.nama}<Ikon n="lanjut" u={18} /></a>}</nav>
          </> : <>
            <h2 ref={judul} tabIndex={-1} className="kuis-tanya">{q.t}</h2>
            <div className="kuis-pilihan" role="group" aria-label="Pilihan jawaban">{urut.map((o, k) => { const nada = !sudah ? undefined : o === 0 ? 'benar' : o === pilih ? 'salah' : 'lain'; return <button key={o} data-n={nada} aria-disabled={sudah} onClick={() => jawabkan(o)}><i>{nada === 'benar' || nada === 'salah' ? <Ikon n={nada} u={18} /> : 'ABCD'[k]}</i><span>{q.o[o]}{nada === 'benar' && <em> (benar)</em>}{nada === 'salah' && <em> (jawabanmu)</em>}</span></button>; })}</div>
            {sudah && <div className="kuis-jelas" ref={hasil} tabIndex={-1}><h3>{pilih === 0 ? 'Benar' : 'Belum tepat'}</h3>{jelas.map((j) => <p key={j.k}>{j.k[0] === 'L' && <b>{j.judul}. </b>}<Kaya t={j.teks} /> <Asal s={j.src} /></p>)}
              <p className="baris-tbl"><button className="tbl utama" onClick={() => aturI(i + 1)}>{i === soal.length - 1 ? 'Lihat hasil' : 'Soal berikutnya'}</button><button className="tbl" onClick={() => putarPotongan(toko, c, q.p)}>{pilih === 0 ? 'Lihat animasinya' : 'Putar lagi animasinya'}</button></p></div>}
          </>}
        </div>
      </aside>
    </div>
  );
}
