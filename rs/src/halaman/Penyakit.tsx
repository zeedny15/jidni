import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { cerita, type Cerita } from '../naskah/alat';
import { indeks } from '../lib/isi';
import { ke, taut, useRute } from '../lib/rute';
import { useProgres } from '../lib/simpan';
import { buatAdegan, type TokoAdegan } from '../three/keadaan';
import { Asal, Kaya } from '../ui/Kaya';
import { Ikon } from '../ui/Ikon';
import { Pemutar } from '../ui/Pemutar';

const TAB = [['definisi', 'Definisi'], ['curiga', 'Kapan curiga'], ['patofisiologi', 'Patofisiologi'], ['obat', 'Fungsi obat'], ['dosis', 'Dosis'], ['penanganan', 'Penanganan']] as const;
type IdTab = (typeof TAB)[number][0];
const FASE_OBAT = ['Masalahnya', 'Obat bekerja', 'Hasilnya'] as const;

export default function HalamanPenyakit() {
  const { bagian: [, id = ''] } = useRute(), [c, atur] = useState<Cerita | null>(null), [galat, aturGalat] = useState(''), [ulang, aturUlang] = useState(0);
  useEffect(() => { let h = true; atur(null); aturGalat(''); cerita(id).then((x) => { if (h) atur(x); }).catch((e: unknown) => { console.error(e); if (h) aturGalat(indeks.penyakit.some((p) => p.id === id) ? 'Halaman ini gagal dimuat. Periksa sambungan, lalu coba lagi.' : 'Penyakit ini tidak ada di materi.'); }); return () => { h = false; }; }, [id, ulang]);
  useEffect(() => { if (c) document.title = `${c.isi.nama} · JIDNI RS`; return () => { document.title = 'JIDNI RS'; }; }, [c]);
  if (galat) return <div className="bagian"><h2>{galat}</h2><p style={{ marginTop: 16 }} className="baris-tbl"><button className="tbl" onClick={() => aturUlang(ulang + 1)}>Coba lagi</button><a className="tbl" href={taut('daftar')}>Daftar penyakit</a></p></div>;
  if (!c) return <div className="bagian" role="status">Memuat…</div>;
  return <Isi key={id} c={c} />;
}

function Isi({ c }: { c: Cerita }) {
  const { isi } = c, { bagian } = useRute(), tab = (TAB.find(([k]) => k === bagian[2])?.[0] ?? 'definisi') as IdTab, obat = tab === 'obat' && bagian[3] !== undefined ? Math.min(c.klip.length - 1, Math.max(0, +bagian[3] || 0)) : null;
  const toko = useMemo(() => buatAdegan(c.utama), [c]), bukaTab = useProgres((s) => s.bukaTab), panel = useRef<HTMLDivElement>(null);
  useEffect(() => { bukaTab(isi.id, tab); panel.current?.scrollTo({ top: 0 }); }, [tab, isi.id, bukaTab]);
  useEffect(() => {
    const { garis } = toko.getState(); if (obat !== null) { if (garis !== c.klip[obat]) toko.aksi.ganti(c.klip[obat]); return; }
    if (garis !== c.utama) toko.setState({ garis: c.utama, t: 0, ruas: 0, main: false, henti: null, bebas: false, ubah: {} });
    if (tab === 'definisi') toko.aksi.satuFase(0); else if (tab === 'curiga') toko.aksi.satuFase(1); else if (tab === 'patofisiologi') toko.aksi.fase(1); else if (tab === 'obat') toko.aksi.satuFase(2); else toko.aksi.fase(2);
  }, [tab, obat, c, toko]);
  useEffect(() => { if (import.meta.env.DEV) (window as unknown as { __cerita: Cerita }).__cerita = c; }, [c]);
  const semua = indeks.penyakit, i = semua.findIndex((p) => p.id === isi.id), sebelum = semua[i - 1], sesudah = semua[i + 1];
  const pindah = useCallback((e: React.KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); const n = (TAB.findIndex(([k]) => k === tab) + d + 6) % 6; ke(`penyakit/${isi.id}/${TAB[n][0]}`); (e.currentTarget.querySelectorAll('[role=tab]')[n] as HTMLElement)?.focus(); }, [tab, isi.id]);
  return (
    <div className="hal-adegan">
      <Pemutar toko={toko} deskripsi={`Animasi 3D ${isi.nama}: keadaan normal, sakit, dan setelah terapi`} namaFase={obat !== null ? FASE_OBAT : undefined} gambar={(f) => `./gambar/${isi.id}-${obat !== null ? 2 : f}.webp`}
        kepala={obat !== null ? <a className="tbl kecil pmt-kembali" href={taut(`penyakit/${isi.id}/patofisiologi`)}><Ikon n="kembali" u={18} />Cerita penyakitnya</a> : undefined} />
      <aside className="panel kaca" aria-label={isi.nama}>
        <div className="panel-kepala"><p className="remah"><a href={taut('daftar')}>Penyakit</a><span>{indeks.modul.find((m) => m.no === isi.modul)?.judul}</span></p><h1>{isi.nama}</h1><span className="skdi">{isi.skdi}</span></div>
        <div className="tab" role="tablist" aria-label="Isi materi" onKeyDown={pindah}>{TAB.map(([k, n]) => <a key={k} role="tab" id={`tab-${k}`} aria-selected={k === tab} aria-controls="isi-tab" tabIndex={k === tab ? 0 : -1} href={taut(`penyakit/${isi.id}/${k}`)}>{n}</a>)}</div>
        <div className="panel-isi" id="isi-tab" role="tabpanel" aria-labelledby={`tab-${tab}`} ref={panel} tabIndex={-1}>
          <IsiTab c={c} tab={tab} obat={obat} toko={toko} />
          <nav className="lanjut" aria-label="Penyakit lain">{sebelum && <a href={taut(`penyakit/${sebelum.id}`)}><Ikon n="kembali" u={18} />{sebelum.nama}</a>}<a href={taut(`kuis/${isi.id}`)}>Kuis {isi.nama}</a>{sesudah && <a href={taut(`penyakit/${sesudah.id}`)}>{sesudah.nama}<Ikon n="lanjut" u={18} /></a>}</nav>
        </div>
      </aside>
    </div>
  );
}
const Kotak = ({ k }: { k?: { teks: string; label?: string; src?: { pdf: string; hal: number } } }) => (k ? <div className="kotak kaca-maroon">{k.label && <b>{k.label}</b>}<p><Kaya t={k.teks} /></p></div> : null);

function IsiTab({ c, tab, obat, toko }: { c: Cerita; tab: IdTab; obat: number | null; toko: TokoAdegan }) {
  const T = c.isi.tab, ruas = useStore(toko, (s) => s.ruas), garis = useStore(toko, (s) => s.garis);
  if (tab === 'definisi') { const d = T.definisi; return <><h2>{d.judul}</h2>{d.paragraf.map((p, i) => <p key={i}><Kaya t={p.teks} /></p>)}<Kotak k={d.kotak} /><Asal s={d.src} /></>; }
  if (tab === 'curiga') { const d = T.curiga; return <><h2>{d.judul}</h2>{d.paragraf?.map((p, i) => <p key={i}><Kaya t={p.teks} /></p>)}{d.bagian.map((b) => <section key={b.judul}><h3>{b.judul}</h3><ul className="butir">{b.isi.map((x, i) => <li key={i}><Kaya t={x.teks} /></li>)}</ul></section>)}<Kotak k={d.kotak} /><Asal s={d.src} /></>; }
  if (tab === 'patofisiologi') {
    const d = T.patofisiologi, n0 = c.naskah.normal.length, aktif = garis === c.utama ? c.naskah.sakit[ruas - n0]?.t : undefined, cocok = (no: number) => c.naskah.sakit.findIndex((n) => n.t!.split('+').includes(`L${no}`));
    return <><h2>{d.judul}</h2><ol className="langkah">{d.langkah.map((l) => { const i = cocok(l.no), on = !!aktif?.split('+').includes(`L${l.no}`); return <li key={l.no}><button aria-current={on ? 'step' : undefined} onClick={() => { if (i >= 0) toko.aksi.langkah(n0 + i); }}><i>{l.no}</i><span><b>{l.judul}</b><Kaya t={l.teks} /></span></button></li>; })}</ol>{d.paragraf.map((p, i) => <p key={i}><Kaya t={p.teks} /></p>)}<Kotak k={d.kotak} /><Asal s={d.src} /></>;
  }
  if (tab === 'obat') { const d = T.obat; return <><h2>{d.judul}</h2>{d.pengantar?.map((p, i) => <p key={i}><Kaya t={p.teks} /></p>)}<p className="petunjuk">Pilih satu obat untuk melihat cara kerjanya.</p><ul className="obat">{d.baris.map((b, i) => <li key={i}><a href={taut(`penyakit/${c.isi.id}/obat/${i}`)} aria-current={obat === i ? 'true' : undefined}><span className="obat-masalah"><Kaya t={b.masalah} /></span><b><Kaya t={b.obat} /></b><span><Kaya t={b.alasan} /></span></a></li>)}</ul><Kotak k={d.kotak} /><Asal s={d.src} /></>; }
  if (tab === 'dosis') { const d = T.dosis; return <><h2>{d.judul}</h2>{d.pengantar?.map((p, i) => <p key={i}><Kaya t={p.teks} /></p>)}<div className="dosis">{d.baris.map((b, i) => <section key={i}><h3><Kaya t={b.sel[0]} /></h3><dl>{b.sel.slice(1).map((s, j) => (s ? <div key={j}><dt>{d.kepala[j + 1]}</dt><dd><Kaya t={s} /></dd></div> : null))}</dl><Asal s={b.src} /></section>)}</div><Kotak k={d.kotak} />{d.acuan && <p className="acuan"><Kaya t={d.acuan} /></p>}<p className="peringatan"><Kaya t={indeks.modul.find((m) => m.no === c.isi.modul)!.peringatan.teks} /></p></>; }
  const d = T.penanganan; return <><h2>{d.judul}</h2><ol className="urutan">{d.urutan.map((p, i) => <li key={i}><Kaya t={p.teks} /></li>)}</ol>{d.rujuk && <section className="rujuk"><h3>{d.rujuk.judul}</h3>{d.rujuk.isi.length > 1 ? <ul className="butir">{d.rujuk.isi.map((x, i) => <li key={i}><Kaya t={x.teks} /></li>)}</ul> : <p><Kaya t={d.rujuk.isi[0]?.teks ?? ''} /></p>}</section>}{!!d.komplikasi?.length && <section><h3>Komplikasi</h3><dl className="komplikasi">{d.komplikasi.map((k) => <div key={k.nama}><dt><Kaya t={k.nama} /></dt><dd><Kaya t={k.alasan} /></dd></div>)}</dl></section>}<Kotak k={d.kotak} /><Asal s={d.src} /></>;
}
