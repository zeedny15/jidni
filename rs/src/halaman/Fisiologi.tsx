import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { ADEGAN, ceritaFis, type CeritaFis, type Geser } from '../naskah/fisiologi';
import { useLebar } from '../lib/ukuran';
import { ke, taut, useRute } from '../lib/rute';
import { useProgres } from '../lib/simpan';
import { kurangiGerak } from '../three/kualitas';
import { buatAdegan, type TokoAdegan } from '../three/keadaan';
import { Grafik } from '../ui/Grafik';
import { Ikon } from '../ui/Ikon';
import { Asal, Kaya } from '../ui/Kaya';
import { Pemutar } from '../ui/Pemutar';

export default function HalamanFisiologi() {
  const { bagian: [, a = '1'] } = useRute(), no = Math.min(9, Math.max(1, Math.round(+a) || 1)), [c, atur] = useState<CeritaFis | null>(null), [galat, aturGalat] = useState(false), [ulang, aturUlang] = useState(0);
  useEffect(() => { let h = true; aturGalat(false); ceritaFis(no).then((x) => { if (h) atur(x); }).catch((e: unknown) => { console.error(e); if (h) aturGalat(true); }); if (no < 9) setTimeout(() => void ceritaFis(no + 1).catch(() => {}), 4000); return () => { h = false; }; }, [no, ulang]);
  useEffect(() => { document.title = `${ADEGAN[no - 1].nama} · Fisiologi · JIDNI RS`; return () => { document.title = 'JIDNI RS'; }; }, [no]);
  if (galat) return <div className="bagian"><h2>Adegan ini gagal dimuat. Periksa sambungan, lalu coba lagi.</h2><p style={{ marginTop: 16 }}><button className="tbl" onClick={() => aturUlang(ulang + 1)}>Coba lagi</button></p></div>;
  if (!c) return <div className="bagian" role="status">Memuat…</div>;
  return <Isi c={c} />;
}

/** Satu panggung untuk sembilan adegan: garis waktunya saja yang berganti, jadi perjalanannya bersambung. */
function Isi({ c }: { c: CeritaFis }) {
  const toko = useMemo(() => buatAdegan(c.utama), []), a = c.adegan, h = c.hal, lebar = useLebar(), [coba, aturCoba] = useState<number | null>(null), [sambung, aturSambung] = useState(!kurangiGerak()), adegan = useProgres((s) => s.adegan), sudah = useProgres((s) => s.fisiologi), panel = useRef<HTMLDivElement>(null), dulu = useRef(c);
  useEffect(() => { aturCoba(null); toko.aksi.ganti(c.utama); panel.current?.scrollTo({ top: 0 }); dulu.current = c; }, [c, toko]);
  const selesai = useStore(toko, (s) => s.garis === c.utama && s.t >= c.utama.total - 0.06);
  useEffect(() => { if (!selesai) return; adegan(a.no); if (!sambung || a.no >= 9) return; const j = setTimeout(() => ke(`fisiologi/${a.no + 1}`), 1600); return () => clearTimeout(j); }, [selesai, sambung, a.no, adegan]);
  const pilih = (i: number) => { aturCoba(i); toko.aksi.ganti(c.coba[i]); if (a.no === 5) toko.aksi.ubah({ napas: 0.8, laju: 1 }); else awalGeser(toko, a.coba.geser); if (a.no !== 3 && !kurangiGerak()) toko.setState({ main: true }); else toko.setState({ main: false, t: 2 }); };
  const kembali = () => { aturCoba(null); toko.aksi.ganti(c.utama); };
  const alat = (
    <section className="coba" aria-label="Grafik dan percobaan">
      {a.grafik && <Grafik key={a.no} jenis={a.grafik} toko={toko} />}
      <div className="coba-kepala"><h2>Coba sendiri</h2>{coba !== null && <button className="tbl kecil" onClick={kembali}><Ikon n="kembali" u={18} />Kembali ke cerita</button>}</div>
      <p>{a.coba.ajakan}</p>
      {(a.coba.tempat.length > 1 || coba === null) && <div className="pilihan" role="group" aria-label="Pilih percobaan">{a.coba.tempat.map((t, i) => <button key={t.nama} aria-pressed={coba === i} onClick={() => pilih(i)}>{a.coba.tempat.length > 1 ? t.nama : 'Mulai mencoba'}</button>)}</div>}
      {coba !== null && a.no === 5 && <AturNapas toko={toko} />}
      {coba !== null && a.coba.geser && <Penggeser key={`${a.no}-${coba}`} daftar={a.coba.geser} toko={toko} />}
      {a.coba.bantu && <p className="kecil">{a.coba.bantu}</p>}
    </section>);
  const hp = lebar <= 820, lanjut = ADEGAN[a.no];
  return (
    <div className="hal-adegan">
      <Pemutar toko={toko} deskripsi={`Animasi 3D fisiologi pernapasan: ${a.nama}`} gambar={`./gambar/fisiologi-${a.no}.webp`} tanpaJalur={coba !== null} bawah={hp ? <div className="coba-hp kaca">{alat}</div> : undefined}
        lapis={selesai && lanjut ? <a className="tbl utama fis-lanjut" href={taut(`fisiologi/${lanjut.no}`)}>Lanjut: {lanjut.nama}<Ikon n="lanjut" u={20} /></a> : undefined} />
      <aside className="panel kaca" aria-label="Fisiologi pernapasan">
        <div className="panel-kepala"><p className="remah"><a href={taut('fisiologi/1')}>Fisiologi</a><span>Adegan {a.no} dari 9</span></p><h1>{a.nama}</h1></div>
        <nav className="fis-nav" aria-label="Sembilan adegan">{ADEGAN.map((x) => <a key={x.no} href={taut(`fisiologi/${x.no}`)} aria-current={x.no === a.no ? 'page' : undefined} aria-label={`${x.no}. ${x.nama}${sudah.includes(x.no) ? ', sudah ditonton' : ''}`} title={x.nama} data-sudah={sudah.includes(x.no) || undefined}>{x.no}</a>)}</nav>
        <div className="panel-isi" ref={panel} tabIndex={-1}>
          {!hp && alat}
          <h2>{h.judul}</h2>{h.paragraf.map((p, i) => <p key={i}><Kaya t={p.teks} /></p>)}
          {h.tabel && <div className="tabel-gulung">{(Array.isArray(h.tabel) ? h.tabel : [h.tabel]).map((t, i) => <table key={i}><thead><tr>{t.kepala.map((k) => <th key={k} scope="col">{k}</th>)}</tr></thead><tbody>{t.baris.map((b, j) => <tr key={j}>{b.sel.map((s, k) => <td key={k}><Kaya t={s} /></td>)}</tr>)}</tbody></table>)}</div>}
          {h.kotak && <div className="kotak kaca-maroon">{h.kotak.label && <b>{h.kotak.label}</b>}<p><Kaya t={h.kotak.teks} /></p></div>}<Asal s={h.src} />
          <label className="saklar"><input type="checkbox" checked={sambung} onChange={(e) => aturSambung(e.target.checked)} />Sambung otomatis ke adegan berikutnya</label>
          <nav className="lanjut" aria-label="Adegan lain">{a.no > 1 && <a href={taut(`fisiologi/${a.no - 1}`)}><Ikon n="kembali" u={18} />{ADEGAN[a.no - 2].nama}</a>}{lanjut ? <a href={taut(`fisiologi/${lanjut.no}`)}>{lanjut.nama}<Ikon n="lanjut" u={18} /></a> : <a href={taut('daftar')}>Lanjut ke penyakit<Ikon n="lanjut" u={18} /></a>}</nav>
        </div>
      </aside>
    </div>
  );
}
const gabung = (d: Geser[], v: Record<string, number>) => { const o: Record<string, number> = {}; for (const g of d) for (const [k, x] of Object.entries(g.ke(v[g.id]))) o[k] = x; if (d.length > 1) { const s = d.reduce((x, g) => x + (v[g.id] * 2 - 1), 0) / d.length; o.geser = s; o.lepas = Math.min(0.95, Math.max(0, 0.3 + s * 0.55)); } return o; };
const awalGeser = (toko: TokoAdegan, d?: Geser[]) => { if (d) toko.aksi.ubah(gabung(d, Object.fromEntries(d.map((g) => [g.id, g.awal])))); };
function Penggeser({ daftar, toko }: { daftar: Geser[]; toko: TokoAdegan }) {
  const [v, atur] = useState(() => Object.fromEntries(daftar.map((g) => [g.id, g.awal]))); const fase = useStore(toko, (s) => s.ubah.fase);
  const ganti = (id: string, x: number) => { const n = { ...v, [id]: x }; atur(n); toko.aksi.ubah(gabung(daftar, n)); if (id !== 'fase' && !kurangiGerak()) toko.setState({ main: true, henti: null }); };
  return <div className="geser-daftar">{daftar.map((g) => { const x = g.id === 'fase' ? fase ?? 0 : v[g.id]; return <label key={g.id}><b>{g.nama}</b><input type="range" className="geser" min={0} max={1} step={0.005} value={x} onChange={(e) => ganti(g.id, +e.target.value)} /><span><i>{g.kiri}</i><i>{g.kanan}</i></span></label>; })}{daftar.length > 1 && <button className="tbl kecil" onClick={() => { const n = Object.fromEntries(daftar.map((g) => [g.id, g.awal])); atur(n); toko.aksi.ubah(gabung(daftar, n)); }}>Kembalikan ke normal</button>}</div>;
}
/** VT dan frekuensi diatur pengguna; ruang rugi anatomis 150 mL dari PDF. */
function AturNapas({ toko }: { toko: TokoAdegan }) {
  const [vt, aturVt] = useState(500), [f, aturF] = useState(12), total = (vt * f) / 1000, alv = ((vt - 150) * f) / 1000, id = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 2 });
  const pasang = (a: number, b: number) => { aturVt(a); aturF(b); toko.aksi.ubah({ napas: (0.8 * a) / 500, laju: b / 12 }); if (!kurangiGerak()) toko.setState({ main: true, henti: null }); };
  return <div className="geser-daftar">
    <div className="pilihan" role="group" aria-label="Contoh dari materi"><button aria-pressed={vt === 500 && f === 12} onClick={() => pasang(500, 12)}>500 mL × 12</button><button aria-pressed={vt === 250 && f === 24} onClick={() => pasang(250, 24)}>250 mL × 24</button></div>
    <label><b>Kedalaman napas: {id(vt)} mL</b><input type="range" className="geser" min={200} max={1000} step={50} value={vt} onChange={(e) => pasang(+e.target.value, f)} /></label>
    <label><b>Frekuensi: {f} kali per menit</b><input type="range" className="geser" min={6} max={36} step={1} value={f} onChange={(e) => pasang(vt, +e.target.value)} /></label>
    <div className="bagi-vt" aria-hidden="true"><span style={{ flex: 150 }}>150</span><span style={{ flex: vt - 150 }}>{id(vt - 150)}</span></div><p className="kecil">Tiap napas: 150 mL berhenti di ruang rugi, sisanya sampai ke alveolus.</p>
    <dl className="angka"><div><dt>Masuk per menit</dt><dd>{id(total)} L</dd></div><div><dt>Ventilasi alveolar</dt><dd>{id(alv)} L</dd></div></dl>
  </div>;
}
