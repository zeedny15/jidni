import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Dna, HeartPulse, Microscope, Pill, Stethoscope, Syringe, TestTube2, Activity } from 'lucide-react';
import { LogoMark } from '../components/Brand';
import { DISEASES } from '../../engine/data';
import { diseaseArt } from '../lib/diseaseArt';
import { setPortraits } from '../lib/heroes';
import { detectWebGL, setWebGL } from '../lib/gfx';
import { getPrefs } from '../lib/prefs';
import { sfx, syncMusic } from '../lib/sound';

const TIPS = [
  'Jawab benar kasus klinis untuk berhak membeli penyakit.',
  'Di petak milik lawan, jawaban benar memotong sewa 50%.',
  'Kuasai satu kelompok sistem organ untuk membangun Modul Pemahaman.',
  'Empat modul dapat ditukar menjadi Sertifikat Kompetensi — sewa 150%!',
  'Dadu kembar tiga kali berturut-turut? Langsung ke Ruang Isolasi.',
  'Setiap melewati Mulai, terima 200 koin dari bank.',
  'Penguji membacakan kunci jawaban agar semua pemain ikut belajar.',
];

const FLOATERS = [HeartPulse, Pill, Microscope, Syringe, Dna, Stethoscope, TestTube2, Activity];

function preloadImage(src: string) {
  return new Promise<void>((res) => {
    const i = new Image();
    i.onload = () => (i.decode ? i.decode().catch(() => {}).then(() => res()) : res());
    i.onerror = () => res();
    i.src = src;
  });
}

/** Layar pemuatan: memuat font, ilustrasi, dan merender potret hero 3D, lalu "ketuk untuk mulai". */
export function Boot({ resume, onDone }: { resume: boolean; onDone: () => void }) {
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('Menyiapkan bangsal…');
  const [ready, setReady] = useState(false);
  const [tip, setTip] = useState(() => Math.floor(Math.random() * TIPS.length));
  const fact = useMemo(() => DISEASES[Math.floor(Math.random() * DISEASES.length)], []);

  useEffect(() => {
    const t = setInterval(() => setTip((x) => (x + 1) % TIPS.length), 2600);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let alive = true;
    const t0 = performance.now();
    (async () => {
      let p = 0;
      const bump = (to: number) => {
        p = Math.max(p, to);
        if (alive) setProgress(p);
      };
      setStatus('Memuat huruf & ilustrasi organ…');
      const imgs = DISEASES.map((d) => diseaseArt(d.id)).filter(Boolean) as string[];
      let n = 0;
      await Promise.all([
        document.fonts?.ready.catch(() => {}),
        ...imgs.map((src) => preloadImage(src).then(() => bump(0.05 + (++n / imgs.length) * 0.35))),
      ]);
      bump(0.42);
      const gl = getPrefs().graphics !== 'off' && detectWebGL();
      setWebGL(gl);
      if (gl) {
        setStatus('Merender karakter 3D…');
        try {
          const { renderPortraits } = await import('../three/portraits');
          const p = await renderPortraits((d, total) => bump(0.45 + (d / total) * 0.5));
          setPortraits(p);
        } catch {
          setWebGL(false);
        }
      }
      bump(1);
      setStatus('Siap!');
      const min = 1100 - (performance.now() - t0);
      if (min > 0) await new Promise((r) => setTimeout(r, min));
      if (alive) setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const start = () => {
    if (!ready) return;
    sfx.unlock();
    sfx.start();
    syncMusic();
    onDone();
  };

  return (
    <motion.div className="absolute inset-0 overflow-hidden game-bg" exit={{ opacity: 0, scale: 1.04 }} transition={{ duration: 0.45 }} onPointerDown={start}>
      <div className="absolute inset-0 hex-bg" />
      <div className="absolute inset-0 vignette" />
      {FLOATERS.map((Icon, i) => (
        <div
          key={i}
          className="absolute text-brand-300/15"
          style={{ left: `${6 + ((i * 13) % 88)}%`, top: `${10 + ((i * 29) % 70)}%`, animation: `drift ${7 + (i % 4)}s ease-in-out ${i * 0.6}s infinite` }}
        >
          <Icon size={34 + (i % 3) * 14} strokeWidth={1.4} />
        </div>
      ))}

      <div className="relative flex h-full flex-col items-center justify-center">
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 14 }} className="relative">
          <div className="absolute -inset-10 rounded-full bg-brand-400/20 blur-3xl" />
          <LogoMark size={104} className="relative drop-shadow-[0_12px_40px_rgba(45,212,191,.55)]" />
        </motion.div>
        <motion.h1 initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 }} className="mt-5 font-game text-[64px] font-black italic leading-none tracking-tight text-glow">
          PATHO<span className="text-gradient">POLY</span>
        </motion.h1>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }} className="mt-2 font-game text-sm font-semibold uppercase tracking-[0.45em] text-brand-200/80">
          Learn Pathophysiology Through Play
        </motion.div>

        <div className="mt-12 h-[86px] w-[520px]">
          <AnimatePresence mode="wait">
            {!ready ? (
              <motion.div key="load" exit={{ opacity: 0, y: -8 }}>
                <div className="flex items-end justify-between font-game text-[13px] font-semibold text-slate-300">
                  <span>{status}</span>
                  <span className="tabular-nums text-brand-200">{Math.round(progress * 100)}%</span>
                </div>
                <div className="relative mt-2 h-3 overflow-hidden rounded-full bg-navy-950/80 ring-1 ring-brand-300/25">
                  <motion.div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-brand-600 via-brand-400 to-med-400 shadow-[0_0_18px_#2dd4bf]" animate={{ width: `${progress * 100}%` }} transition={{ ease: 'easeOut', duration: 0.3 }} />
                  <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_14px,#ffffff14_14px_16px)]" />
                </div>
                <AnimatePresence mode="wait">
                  <motion.p key={tip} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 text-center text-[13px] text-slate-400">
                    <span className="font-semibold text-amber-200">Tips · </span>
                    {TIPS[tip]}
                  </motion.p>
                </AnimatePresence>
              </motion.div>
            ) : (
              <motion.button
                key="tap"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                onClick={start}
                className="mx-auto flex flex-col items-center gap-2"
                data-testid="tap-to-start"
              >
                <span className="font-game text-[26px] font-extrabold tracking-[0.3em] text-white" style={{ animation: 'glow-pulse 1.6s ease-in-out infinite' }}>
                  {resume ? 'KETUK UNTUK MELANJUTKAN' : 'KETUK UNTUK MULAI'}
                </span>
                <span className="text-[13px] text-slate-400">
                  Tahukah kamu? <b className="text-slate-200">{fact.name}</b> — {fact.summary.split('. ')[0]}.
                </span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>
      <div className="absolute bottom-3 left-0 right-0 text-center text-[11px] text-slate-500">PKM-K · Fakultas Kedokteran UPN “Veteran” Jawa Timur · Ilustrasi: Servier Medical Art (CC BY 4.0)</div>
    </motion.div>
  );
}
