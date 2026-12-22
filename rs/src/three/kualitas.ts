import { create } from 'zustand';

/** 0 hemat, 1 sedang, 2 tinggi. LOD model = 2 - tingkat. */
export type Tingkat = 0 | 1 | 2;
export const hpKah = () => matchMedia('(pointer: coarse)').matches || innerWidth < 820;
export const kurangiGerak = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let hasilWebgl: boolean | null = null;
export function webglAda() {
  if (hasilWebgl === null) {
    if (new URLSearchParams(location.search).has('tanpa3d')) return (hasilWebgl = false);
    try { const c = document.createElement('canvas'); const g = c.getContext('webgl2'); hasilWebgl = !!g; g?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { hasilWebgl = false; }
  }
  return hasilWebgl;
}
function tebak(): Tingkat {
  const q = new URLSearchParams(location.search).get('mutu'); if (q) return Number(q) as Tingkat;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8, inti = navigator.hardwareConcurrency ?? 4;
  if (hpKah()) return mem <= 3 || inti <= 4 ? 0 : 1;
  return mem <= 4 || inti <= 2 ? 1 : 2;
}
interface Mutu { tingkat: Tingkat; dpr: number; turun: () => void }
export const useMutu = create<Mutu>((set, get) => ({
  tingkat: typeof window === 'undefined' ? 1 : tebak(), dpr: typeof window === 'undefined' ? 1 : Math.min(devicePixelRatio || 1, hpKah() ? 1.75 : 2),
  // urutan penghematan bila fps turun: resolusi dulu, lalu efek, lalu resolusi lagi
  turun: () => { const { tingkat, dpr } = get(); if (dpr > 1.25) set({ dpr: 1.25 }); else if (tingkat > 0) set({ tingkat: (tingkat - 1) as Tingkat, dpr: 1.25 }); else if (dpr > 0.8) set({ dpr: Math.max(0.8, dpr - 0.25) }); },
}));
