import { useEffect, useMemo, useState } from 'react';
import { indeks } from '../lib/isi';
import { LOKASI, type IdLokasi } from '../lib/lokasi';
import { taut } from '../lib/rute';
import { useProgres } from '../lib/simpan';
import { useLebar } from '../lib/ukuran';
import { ADEGAN } from '../naskah/fisiologi';
import { DaftarModul } from '../ui/DaftarModul';
import { SetDada } from '../set/dada';
import { Panggung } from '../three/Panggung';
import { susunGaris, type Kam, type Langkah } from '../three/inti';
import { buatAdegan } from '../three/keadaan';
import { srcGambar } from '../lib/gambar';
import { kurangiGerak, webglAda } from '../three/kualitas';

const nama = (id: string) => indeks.penyakit.find((p) => p.id === id)!.nama;
const garis = (kam: string | Kam, dari?: string | Kam) => {
  const p = { iga: 0.0, kepala: 1, kulit: 1, tulang: 0, napas: 1, laju: 0.8, udara: 0, otot: 0 }, l = (k: string | Kam, dur: number): Langkah => ({ set: 'dada', p, dari: p, kam: k, label: LOKASI.map((x) => x.id), fase: 0, dur, trans: 1.6, teks: { judul: '', teks: '' } });
  const a = dari ? [l(dari, 0.01), { ...l(kam, 3600), dari: undefined }] : [l(kam, 3600)]; return susunGaris(a, () => new SetDada().awal);
};
export default function Beranda() {
  const lebar = useLebar(), [pilih, aturPilih] = useState<IdLokasi | null>(null), tiga = webglAda(), sudah = useProgres((s) => s.fisiologi);
  const toko = useMemo(() => buatAdegan(garis('beranda'), { main: !kurangiGerak() }), []);
  useEffect(() => { const l = LOKASI.find((x) => x.id === pilih), s = toko.getState(); const kam = l ? (l.kam as unknown as Kam) : 'beranda', lama = s.garis.ruas[s.garis.ruas.length - 1].kam; if (kam === lama) return; toko.setState({ garis: garis(kam, lama), t: 0.02, ruas: 1, bebas: false }); }, [pilih, toko]);
  const klik = (id: string) => { const m: Record<string, IdLokasi> = { faring: 'faring', laring: 'laring', saluran: 'bronkus', rawan: 'trakea', paru_ka: 'alveolus', paru_ki: 'alveolus', pembuluh: 'pembuluh', jantung: 'pembuluh' }; if (m[id]) aturPilih(m[id]); };
  const opsi = useMemo(() => ({ saatKlik: klik, saatLabel: (id: string) => aturPilih(id as IdLokasi), zoom: false, ruang: lebar > 1100 ? { kiri: 400, kanan: 340, bawah: 0 } : lebar > 820 ? { kiri: 310, kanan: 290, bawah: 0 } : undefined }), [lebar]);
  return (
    <>
      <section className="beranda-atas" aria-label="Dada 3D">
        <div className="pembuka"><h1>Lihat kenapa napas bisa sakit.</h1><p>Klik satu bagian jalan napas, lalu putar animasinya. Kamu akan melihat dari mana gejalanya datang dan apa yang dikerjakan obatnya.</p>
          <div className="baris-tbl"><a className="tbl utama" href={taut('fisiologi')}>Mulai dari fisiologi</a><a className="tbl" href={taut('daftar')}>20 penyakit</a></div></div>
        {!tiga && <div className="panggung beranda-diam"><img src={srcGambar('beranda')} alt="Dada manusia dengan paru, trakea, jantung, dan diafragma" width={720} height={450} /><span className="lencana">Model anatomi</span></div>}
        {tiga && <Panggung toko={toko} opsi={opsi} deskripsi="Dada manusia 3D yang bernapas pelan, dengan paru, trakea, jantung, dan diafragma" />}
        <div className="lokasi kaca"><h2>Pilih lokasinya</h2><ul className="lok-daftar">{LOKASI.map((l) => <li key={l.id}><button aria-expanded={pilih === l.id} onClick={() => aturPilih(pilih === l.id ? null : l.id)}>{l.nama}<span>{l.p.length}</span></button>
          {pilih === l.id && <div className="lok-isi"><p>{l.ket}</p>{l.p.map((p) => <a key={p} href={taut(`penyakit/${p}`)}>{nama(p)}</a>)}</div>}</li>)}</ul></div>
      </section>
      <section className="bagian"><header><h2>Fisiologi, dari hidung sampai otak</h2><p>Sembilan adegan yang bersambung. Mulai dari sini kalau ingin tahu dulu bagaimana napas yang sehat bekerja.</p></header>
        <ol className="jalan">{ADEGAN.map((a) => <li key={a.no}><a className="kaca" href={taut(`fisiologi/${a.no}`)} data-sudah={sudah.includes(a.no) || undefined}><i>{a.no}</i><span>{a.nama}</span></a></li>)}</ol></section>
      <section className="bagian"><header><h2>20 penyakit</h2><p>Tiap halaman punya animasi keadaan normal, sakit, dan setelah terapi. Gambar berlatar terang adalah model anatomi. Gambar berlatar gelap adalah ilustrasi, tidak sesuai skala.</p></header><DaftarModul tingkat="h3" /></section>
    </>
  );
}
