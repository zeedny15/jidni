import { create } from 'zustand';

/** 0 hemat, 1 sedang, 2 tinggi. */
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
const paksa = () => { const q = typeof window === 'undefined' ? null : new URLSearchParams(location.search).get('mutu'); return q === null ? null : (Math.min(2, Math.max(0, Number(q) || 0)) as Tingkat); };
/** ?mutu=… di alamat mematikan penyesuaian otomatis */
export const PAKSA = paksa() !== null;
/** Safari tidak menyebut besar memorinya, jadi dianggap cukup. */
const memori = () => (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
function tebak(): Tingkat {
  const p = paksa(); if (p !== null) return p; if (hpKah()) return memori() <= 2 ? 0 : 1; return memori() <= 4 || (navigator.hardwareConcurrency ?? 4) <= 2 ? 1 : 2;
}
/** Kerapatan model (LOD = 2 - rinci), ditetapkan sekali di awal. Di layar HP tingkat 1 dan 2 tidak terbedakan mata. */
function tebakRinci(): Tingkat { return paksa() ?? (hpKah() || memori() <= 3 ? 1 : 2); }
interface Mutu { /** efek: 0 dasar, 1 + bayangan sela, 2 + bayangan jatuh dan pendar */ tingkat: Tingkat; /** kerapatan model dan butir */ rinci: Tingkat; /** resolusi penuh untuk layar ini */ penuh: number; /** bagian resolusi yang dipakai saat animasi berjalan (1 = penuh) */ skala: number; naikKe: number; turun: (parah: boolean) => void; naik: () => void; ukur: () => void }
/**
 * Resolusi penuh: mengikuti piksel asli layar. Layar biasa (1×) digambar 1,5× lalu diperkecil supaya tepinya halus.
 * Dibatasi jumlah piksel supaya layar yang sangat besar tidak kewalahan.
 */
function resolusiPenuh() {
  const asli = devicePixelRatio || 1, hp = hpKah(), maks = Math.sqrt((hp ? 5.2e6 : 8.4e6) / Math.max(1, innerWidth * innerHeight));
  return Math.max(1, Math.min(hp ? Math.min(3, Math.max(asli, 1.5)) : Math.min(2.5, Math.max(asli, 1.5)), maks));
}
const SKALA = [1, 0.85, 0.7];
export const useMutu = create<Mutu>((set, get) => ({
  tingkat: typeof window === 'undefined' ? 1 : tebak(), rinci: typeof window === 'undefined' ? 1 : tebakRinci(), penuh: typeof window === 'undefined' ? 1 : resolusiPenuh(), skala: 1, naikKe: 0,
  // Urutan penghematan bila gerakan tersendat: bayangan dan pendar dulu, baru resolusi, dan paling rendah 70%.
  turun: (parah) => { const { tingkat, skala } = get(), i = SKALA.indexOf(skala); if (tingkat === 2) set({ tingkat: 1 }); else if (!parah) return; else if (i < SKALA.length - 1) set({ skala: SKALA[i + 1] }); else if (tingkat > 0) set({ tingkat: 0 }); },
  // Tersendat sesaat tidak boleh menurunkan resolusi selamanya, jadi dicoba naik lagi (paling banyak dua kali).
  naik: () => { const { skala, naikKe } = get(), i = SKALA.indexOf(skala); if (i > 0 && naikKe < 2) set({ skala: SKALA[i - 1], naikKe: naikKe + 1 }); },
  ukur: () => { const p = resolusiPenuh(); if (Math.abs(p - get().penuh) > 0.05) set({ penuh: p }); },
}));
if (typeof window !== 'undefined') addEventListener('resize', () => useMutu.getState().ukur());
