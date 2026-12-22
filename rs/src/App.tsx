import { Suspense, lazy, useEffect, useRef } from 'react';
import { taut, useRute } from './lib/rute';
const Beranda = lazy(() => import('./halaman/Beranda'));
const Penyakit = lazy(() => import('./halaman/Penyakit'));
const Fisiologi = lazy(() => import('./halaman/Fisiologi'));
const Uji = import.meta.env.DEV ? lazy(() => import('./halaman/Uji')) : null;
const NAV = [['fisiologi', 'Fisiologi'], ['daftar', 'Penyakit'], ['bandingkan', 'Bandingkan'], ['kuis', 'Kuis'], ['kredit', 'Kredit']] as const;

export function App() {
  const { bagian: [h = ''] } = useRute(), utama = useRef<HTMLElement>(null), pertama = useRef(true);
  useEffect(() => { if (pertama.current) { pertama.current = false; return; } if (h !== 'daftar') scrollTo(0, 0); utama.current?.focus({ preventScroll: true }); }, [h]);
  if (Uji && h === 'uji') return <Suspense><Uji /></Suspense>;
  return (
    <>
      <a className="lewati" href="#utama" onClick={(e) => { e.preventDefault(); utama.current?.focus(); }}>Langsung ke isi</a>
      <header className="kepala"><a className="merek" href={taut('')}><img src="./ikon.svg" alt="" />JIDNI RS</a>
        <nav className="nav" aria-label="Utama">{NAV.map(([k, n]) => <a key={k} href={taut(k)} aria-current={h === k || (k === 'daftar' && h === 'penyakit') ? 'page' : undefined}>{n}</a>)}</nav></header>
      <main id="utama" ref={utama} tabIndex={-1} style={{ outline: 'none' }}><Suspense fallback={<div className="bagian" role="status">Memuat…</div>}>{h === 'penyakit' ? <Penyakit /> : h === 'fisiologi' ? <Fisiologi /> : <Beranda />}</Suspense></main>
      <footer className="kaki"><strong>Untuk belajar. Bukan acuan dosis pasien.</strong><span>Isi dari JIDNI RS 0–4. Sumber model di halaman <a href={taut('kredit')}>Kredit</a>.</span></footer>
    </>
  );
}
