import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, Play, X } from 'lucide-react';
import { Wordmark } from './Brand';
import { go } from '../lib/router';
import { sfx, syncMusic } from '../lib/sound';

export function SiteNav() {
  const [open, setOpen] = useState(false);
  const links: [string, string][] = [
    ['/cara-bermain', 'Cara Bermain'],
    ['/kartu', 'Perpustakaan Kartu'],
    ['/tentang', 'Tentang'],
  ];
  return (
    <nav className="sticky top-0 z-40 border-b border-white/5 bg-navy-950/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
        <button onClick={() => go('/')} aria-label="Beranda PATHOPOLY">
          <Wordmark size="sm" />
        </button>
        <div className="ml-auto hidden items-center gap-1 md:flex">
          {links.map(([to, label]) => (
            <button key={to} onClick={() => go(to)} className="rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-300 hover:bg-white/5 hover:text-white">
              {label}
            </button>
          ))}
          <PlayButton className="ml-2 px-4 py-2 text-sm" />
        </div>
        <button className="ml-auto grid size-10 place-items-center rounded-xl bg-white/5 md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu">
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden md:hidden">
            <div className="space-y-1 px-4 pb-4">
              {links.map(([to, label]) => (
                <button key={to} onClick={() => (setOpen(false), go(to))} className="block w-full rounded-xl px-3 py-2.5 text-left font-semibold text-slate-200 hover:bg-white/5">
                  {label}
                </button>
              ))}
              <PlayButton className="mt-2 w-full" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}

export function PlayButton({ className = '', label = 'PLAY NOW' }: { className?: string; label?: string }) {
  return (
    <button
      className={`btn-primary font-extrabold tracking-wide ${className}`}
      onClick={() => {
        sfx.unlock();
        syncMusic();
        sfx.click();
        go('/main');
      }}
    >
      <Play size={18} fill="currentColor" /> {label}
    </button>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-white/5 bg-navy-950">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-10 md:flex-row md:items-center">
        <div>
          <Wordmark size="sm" tagline />
          <p className="mt-4 max-w-md text-sm text-slate-400">
            Permainan papan edukasi kedokteran untuk belajar patofisiologi. Dikembangkan dari proposal Program Kreativitas Mahasiswa – Kewirausahaan (PKM-K) oleh tim
            mahasiswa Fakultas Kedokteran UPN “Veteran” Jawa Timur.
          </p>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-400 md:ml-auto">
          <button onClick={() => go('/cara-bermain')} className="hover:text-white">Cara Bermain</button>
          <button onClick={() => go('/kartu')} className="hover:text-white">Perpustakaan Kartu</button>
          <button onClick={() => go('/tentang')} className="hover:text-white">Tentang</button>
          <button onClick={() => go('/main')} className="hover:text-white">Main</button>
        </div>
      </div>
      <div className="border-t border-white/5 py-4 text-center text-xs text-slate-500">
        Ringkasan patofisiologi disusun berdasarkan Robbins & Kumar Basic Pathology (Kumar, Abbas & Aster, 2023) sebagaimana dikutip dalam proposal. Media belajar — bukan pengganti buku ajar.
        <br />
        Ilustrasi organ & penyakit:{' '}
        <a className="underline hover:text-slate-300" href="https://smart.servier.com" target="_blank" rel="noreferrer">
          Servier Medical Art
        </a>{' '}
        (
        <a className="underline hover:text-slate-300" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>
        ) —{' '}
        <button className="underline hover:text-slate-300" onClick={() => go('/tentang')}>
          rincian kredit
        </button>
        .
      </div>
    </footer>
  );
}

export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-app">
      <SiteNav />
      {children}
      <SiteFooter />
    </div>
  );
}
