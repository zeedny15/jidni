import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Maximize, RotateCw, Smartphone } from 'lucide-react';

/**
 * Panggung landscape 16:9. Seluruh antarmuka dirancang pada resolusi logis
 * (lebar 900–1600, tinggi 500–860) lalu diskalakan agar proporsional di laptop,
 * tablet, maupun ponsel dalam posisi landscape — tanpa elemen terpotong.
 */
export interface StageInfo {
  /** Faktor skala dari unit desain ke piksel CSS layar */
  s: number;
  w: number;
  h: number;
  ox: number;
  oy: number;
}

const MIN_W = 900;
const MIN_H = 500;
const MAX_W = 1600;
const MAX_H = 860;

export function computeStage(vw: number, vh: number): StageInfo {
  let s = Math.min(vw / MIN_W, vh / MIN_H);
  s = Math.min(s, Math.max(1.15, vh / MAX_H, vw / MAX_W));
  const w = Math.min(vw / s, MAX_W);
  const h = Math.min(vh / s, MAX_H);
  return { s, w, h, ox: (vw - w * s) / 2, oy: (vh - h * s) / 2 };
}

const Ctx = createContext<StageInfo>(computeStage(1280, 720));
export const useStage = () => useContext(Ctx);

/** Konversi persegi dari koordinat layar (getBoundingClientRect) ke koordinat panggung */
export function toStageRect(r: DOMRect, st: StageInfo) {
  return { left: (r.left - st.ox) / st.s, top: (r.top - st.oy) / st.s, width: r.width / st.s, height: r.height / st.s, right: (r.right - st.ox) / st.s, bottom: (r.bottom - st.oy) / st.s };
}

function viewport() {
  const vv = window.visualViewport;
  return { vw: Math.round(vv?.width ?? window.innerWidth), vh: Math.round(vv?.height ?? window.innerHeight) };
}

export function isPortraitDevice() {
  const { vw, vh } = viewport();
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  return vh > vw && (coarse || Math.min(vw, vh) < 700);
}

export function Stage({ children }: { children: ReactNode }) {
  const [st, setSt] = useState(() => {
    const { vw, vh } = viewport();
    return computeStage(vw, vh);
  });
  const [portrait, setPortrait] = useState(isPortraitDevice);
  useEffect(() => {
    const on = () => {
      const { vw, vh } = viewport();
      setSt(computeStage(vw, vh));
      setPortrait(isPortraitDevice());
    };
    window.addEventListener('resize', on);
    window.visualViewport?.addEventListener('resize', on);
    window.addEventListener('orientationchange', on);
    return () => {
      window.removeEventListener('resize', on);
      window.visualViewport?.removeEventListener('resize', on);
      window.removeEventListener('orientationchange', on);
    };
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#02070f]">
      <div className="absolute inset-0 game-bg opacity-60" />
      <div
        id="stage"
        className="absolute left-0 top-0 overflow-hidden"
        style={{ width: st.w, height: st.h, transform: `translate(${st.ox}px, ${st.oy}px) scale(${st.s})`, transformOrigin: '0 0' }}
      >
        <Ctx.Provider value={st}>{children}</Ctx.Provider>
      </div>
      {portrait && <RotateOverlay />}
    </div>
  );
}

export async function enterFullscreenLandscape() {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
  } catch {
    /* tidak didukung (mis. iPhone) */
  }
  try {
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
  } catch {
    /* tidak didukung */
  }
}

function RotateOverlay() {
  const canFs = typeof document.documentElement.requestFullscreen === 'function';
  return (
    <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center gap-6 bg-[#030b16] px-8 text-center game-bg">
      <div className="absolute inset-0 hex-bg opacity-60" />
      <div className="relative">
        <div className="absolute -inset-8 rounded-full bg-brand-400/15 blur-2xl" />
        <motion.div className="relative grid size-28 place-items-center rounded-[28px] border-2 border-brand-300/60 bg-navy-900/80 text-brand-200" style={{ animation: 'rotate-hint 2.6s ease-in-out infinite' }}>
          <Smartphone size={58} strokeWidth={1.6} />
        </motion.div>
        <RotateCw className="absolute -right-6 -top-5 text-amber-300" size={30} />
      </div>
      <div className="relative">
        <div className="font-game text-3xl font-extrabold tracking-wide text-white">PUTAR PERANGKAT</div>
        <p className="mt-2 text-[15px] text-slate-300">PATHOPOLY dimainkan dalam mode landscape. Putar ponselmu ke posisi mendatar untuk melanjutkan.</p>
      </div>
      {canFs && (
        <button onClick={enterFullscreenLandscape} className="press relative inline-flex items-center gap-2 rounded-2xl bg-gradient-to-b from-brand-300 to-brand-600 px-6 py-3 font-game font-bold text-navy-950 shadow-[0_10px_30px_-10px_#14b8a6]">
          <Maximize size={18} /> Layar penuh & landscape
        </button>
      )}
      <p className="relative text-xs text-slate-500">Pastikan kunci rotasi layar dinonaktifkan.</p>
    </div>
  );
}
