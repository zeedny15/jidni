"use client";
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Theme = "dark" | "light";
export type Quality = "auto" | "low" | "medium" | "high";
export interface Hist { t: number; kind: "modul" | "struktur" | "simulasi" | "aktivitas"; label: string; href: string }
export interface Mark { href: string; title: string; kind: string; t: number }
export interface SimRun { t: number; lab: string; label: string; detail: string; href: string }
export interface Practice { t: number; correct: number; total: number }
export interface Annot { id: string; type: "panah" | "ukur" | "lingkar" | "teks"; x: number; y: number; x2: number; y2: number; text: string }

export interface Learner {
  name: string;
  visits: Record<string, { n: number; last: number }>;
  done: Record<string, number>;
  bookmarks: Mark[];
  structures: Record<string, number>;
  history: Hist[];
  sims: SimRun[];
  practice: Practice[];
  annots: Record<string, Annot[]>;
}
interface Prefs { theme: Theme; quality: Quality; motion: "full" | "reduce"; volume: number; rail: boolean }
interface Actions {
  set: (p: Partial<Prefs & Pick<Learner, "name">>) => void;
  visit: (path: string, label: string) => void;
  complete: (id: string, label: string, href: string) => void;
  uncomplete: (id: string) => void;
  explore: (id: string, label: string) => void;
  logSim: (s: Omit<SimRun, "t">) => void;
  toggleMark: (m: Omit<Mark, "t">) => void;
  addPractice: (p: Omit<Practice, "t">) => void;
  setAnnots: (img: string, a: Annot[]) => void;
  load: (l: Learner) => void;
  reset: () => void;
}
export type Store = Learner & Prefs & Actions;

export const emptyLearner = (): Learner => ({
  name: "", visits: {}, done: {}, bookmarks: [], structures: {}, history: [], sims: [], practice: [], annots: {},
});
const push = <T,>(a: T[], x: T, n: number) => [x, ...a].slice(0, n);

export const useStore = create<Store>()(
  persist(
    (set) => ({
      ...emptyLearner(),
      theme: "dark", quality: "auto", motion: "full", volume: 0.8, rail: true,
      set: (p) => set(p),
      visit: (path, label) =>
        set((s) => ({
          visits: { ...s.visits, [path]: { n: (s.visits[path]?.n ?? 0) + 1, last: Date.now() } },
          history: s.history[0]?.href === path ? s.history : push(s.history, { t: Date.now(), kind: "modul", label, href: path }, 120),
        })),
      complete: (id, label, href) =>
        set((s) => (s.done[id] ? s : { done: { ...s.done, [id]: Date.now() }, history: push(s.history, { t: Date.now(), kind: "aktivitas", label, href }, 120) })),
      uncomplete: (id) => set((s) => { const done = { ...s.done }; delete done[id]; return { done }; }),
      explore: (id, label) =>
        set((s) => ({
          structures: { ...s.structures, [id]: Date.now() },
          history: s.structures[id] ? s.history : push(s.history, { t: Date.now(), kind: "struktur", label, href: `/anatomi?s=${id}` }, 120),
        })),
      logSim: (r) =>
        set((s) => {
          const same = s.sims[0] && s.sims[0].lab === r.lab && s.sims[0].label === r.label && Date.now() - s.sims[0].t < 20000;
          return { sims: push(same ? s.sims.slice(1) : s.sims, { ...r, t: Date.now() }, 60) };
        }),
      toggleMark: (m) =>
        set((s) => ({ bookmarks: s.bookmarks.some((b) => b.href === m.href) ? s.bookmarks.filter((b) => b.href !== m.href) : push(s.bookmarks, { ...m, t: Date.now() }, 200) })),
      addPractice: (p) => set((s) => ({ practice: push(s.practice, { ...p, t: Date.now() }, 100) })),
      setAnnots: (img, a) => set((s) => ({ annots: { ...s.annots, [img]: a } })),
      load: (l) => set({ ...l }),
      reset: () => set({ ...emptyLearner() }),
    }),
    { name: "respira-v1", version: 1 },
  ),
);

export const pickLearner = (s: Store): Learner => ({
  name: s.name, visits: s.visits, done: s.done, bookmarks: s.bookmarks, structures: s.structures, history: s.history, sims: s.sims, practice: s.practice, annots: s.annots,
});

const sub = () => () => {};
/** true setelah komponen berjalan di peramban: mencegah beda hasil render server/klien. */
export const useHydrated = () => useSyncExternalStore(sub, () => true, () => false);

/** Kualitas grafis efektif: "auto" menebak dari perangkat. */
export function resolveQuality(q: Quality): Exclude<Quality, "auto"> {
  if (q !== "auto") return q;
  if (typeof window === "undefined") return "medium";
  const mobile = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 820;
  const cores = navigator.hardwareConcurrency || 4;
  if (mobile) return "low";
  return cores >= 8 ? "high" : "medium";
}
