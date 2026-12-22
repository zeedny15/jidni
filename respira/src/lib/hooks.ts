"use client";
import { useCallback, useEffect, useState, useSyncExternalStore, type RefObject } from "react";

const mq = (q: string) => ({ sub: (f: () => void) => { const m = window.matchMedia(q); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, get: () => window.matchMedia(q).matches });
const W = mq("(min-width: 1080px)");
/** Layar cukup lebar untuk panel samping. */
export const useWide = () => useSyncExternalStore(W.sub, W.get, () => true);

/** Layar penuh dengan cadangan CSS untuk peramban tanpa Fullscreen API (iPhone). */
export function useFullscreen(ref: RefObject<HTMLElement | null>): [boolean, () => void] {
  const [full, set] = useState(false);
  useEffect(() => { const f = () => set(document.fullscreenElement === ref.current && !!ref.current); document.addEventListener("fullscreenchange", f); return () => document.removeEventListener("fullscreenchange", f); }, [ref]);
  useEffect(() => {
    const el = ref.current; if (!full || !el || document.fullscreenElement) return;
    el.classList.add("pseudo-full"); const k = (e: KeyboardEvent) => { if (e.key === "Escape") set(false); };
    window.addEventListener("keydown", k); return () => { el.classList.remove("pseudo-full"); window.removeEventListener("keydown", k); };
  }, [full, ref]);
  const toggle = useCallback(() => {
    const el = ref.current; if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen(); else if (full) set(false); else if (el.requestFullscreen) el.requestFullscreen().catch(() => set(true)); else set(true);
  }, [ref, full]);
  return [full, toggle];
}
/** Jeda berbasis requestAnimationFrame untuk simulasi waktu nyata. */
export function useFrameLoop(on: boolean, f: (dt: number, t: number) => void) {
  const [cb] = useState<{ f: typeof f }>(() => ({ f }));
  useEffect(() => { cb.f = f; });
  useEffect(() => { if (!on) return; let id = 0, last = performance.now(); const go = (t: number) => { const dt = Math.min(0.1, (t - last) / 1000); last = t; cb.f(dt, t / 1000); id = requestAnimationFrame(go); }; id = requestAnimationFrame(go); return () => cancelAnimationFrame(id); }, [on, cb]);
}
