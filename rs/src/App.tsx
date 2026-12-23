import { Suspense, lazy, useEffect, useRef } from 'react';
import { taut, useRute } from './lib/rute';
import { Ikon } from './ui/Ikon';
const Beranda = lazy(() => import('./halaman/Beranda'));
const Penyakit = lazy(() => import('./halaman/Penyakit'));
const Fisiologi = lazy(() => import('./halaman/Fisiologi'));
const Daftar = lazy(() => import('./halaman/Daftar'));
const Bandingkan = lazy(() => import('./halaman/Bandingkan'));
const Kuis = lazy(() => import('./halaman/Kuis'));
const Kredit = lazy(() => import('./halaman/Kredit'));
const Uji = import.meta.env.DEV ? lazy(() => import('./halaman/Uji')) : null;
const NAV = [['fisiologi', 'Fisiologi'], ['daftar', 'Penyakit'], ['bandingkan', 'Bandingkan'], ['kuis', 'Kuis'], ['kredit', 'Kredit']] as const;

export function App() {
  const { bagian: [h = ''], cari } = useRute(), utama = useRef<HTMLElement>(null), pertama = useRef(true);
  useEffect(() => { if (pertama.current) { pertama.current = false; return; } scrollTo(0, 0); utama.current?.focus({ preventScroll: true }); }, [h]);
  if (Uji && h === 'uji') return <Suspense><Uji /></Suspense>;
  return (
    <>
      <a className="lewati" href="#utama" onClick={(e) => { e.preventDefault(); utama.current?.focus(); }}>Langsung ke isi</a>
      <header className="kepala"><a className="merek" href={taut('')}><img src={(document.querySelector('link[rel=icon]') as HTMLLinkElement | null)?.href} alt="" />JIDNI RS</a>
        <nav className="nav" aria-label="Utama">{NAV.map(([k, n]) => <a key={k} href={taut(k)} aria-current={h === k || (k === 'daftar' && h === 'penyakit') ? 'page' : undefined}>{n}</a>)}</nav>
        <a className="cari-tbl" href={taut('daftar?q=')} aria-label="Cari di semua materi"><Ikon n="cari" /><span>Cari</span></a></header>
      <main id="utama" ref={utama} tabIndex={-1} style={{ outline: 'none' }}><Suspense fallback={<div className="bagian" role="status">Memuat…</div>}>{h === 'penyakit' ? <Penyakit /> : h === 'fisiologi' ? <Fisiologi /> : h === 'daftar' ? <Daftar key={cari.has('q') ? 'cari' : 'daftar'} /> : h === 'bandingkan' ? <Bandingkan /> : h === 'kuis' ? <Kuis /> : h === 'kredit' ? <Kredit /> : <Beranda />}</Suspense></main>
      <footer className="kaki"><strong>Untuk belajar. Bukan acuan dosis pasien.</strong><span>Isi dari JIDNI RS 0–4. Sumber model di halaman <a href={taut('kredit')}>Kredit</a>.</span></footer>
    </>
  );
}
