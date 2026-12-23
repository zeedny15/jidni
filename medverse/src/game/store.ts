import { create } from 'zustand'
import type { Res, Zone } from '../engine/Engine'
import type { Outfit } from '../engine/avatar'
import type { Quality } from '../engine/Post'
import type { BlockId } from '../data/blocks'

export type PageId = 'character' | 'map' | 'academy' | 'clinical' | 'missions' | 'achievements' | 'settings' | 'inventory' | 'credits'
export type Panel = { k: 'dialog'; npc: string } | { k: 'lab'; id: BlockId } | { k: 'sim'; id: string } | { k: 'case'; id: string } | { k: 'osce' } | { k: 'soca' } | { k: 'lift' } | { k: 'quiz'; block: BlockId; back?: Panel } | { k: 'card'; id: string } | { k: 'photo' }
export interface Settings { quality: Quality | 'auto'; sens: number; invert: boolean; master: number; music: number; sfx: number; amb: number; voices: boolean; tod: number; todAuto: boolean; fps: boolean; ai: boolean; aiKey: string; aiModel: string; res: Res; edge: number }
export interface Save {
  v: 1; started: boolean; xp: number; visited: string[]; talked: string[]; parts: Record<string, string[]>; sims: Record<string, number>; quiz: Record<string, number>; cases: Record<string, { score: number; n: number }>; osce: number; soca: number; cards: string[]; flags: Record<string, boolean>; ach: string[]; read: string[]
  outfit: Outfit; acc: { steth: boolean; id: boolean; watch: boolean }; pos: [number, number, number, number]; dist: number; time: number; claimed: string[]; day: { d: string; c: Record<string, number>; done: string[] }; miss: Record<string, string[]>
}
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` }
const blank = (): Save => ({ v: 1, started: false, xp: 0, visited: [], talked: [], parts: {}, sims: {}, quiz: {}, cases: {}, osce: 0, soca: 0, cards: [], flags: {}, ach: [], read: [], outfit: 'coat', acc: { steth: true, id: true, watch: true }, pos: [0, 0.06, 66, Math.PI], dist: 0, time: 0, claimed: [], day: { d: today(), c: {}, done: [] }, miss: {} })
const KEY = 'medverse.save.v1', SKEY = 'medverse.settings.v1'
const get = <T,>(k: string, d: T): T => { try { const s = localStorage.getItem(k); return s ? { ...d, ...JSON.parse(s) } : d } catch { return d } }
export const DEF: Settings = { quality: 'auto', sens: 1, invert: false, master: 0.8, music: 0.5, sfx: 0.8, amb: 0.7, voices: false, tod: 17.25, todAuto: false, fps: false, ai: false, aiKey: '', aiModel: 'claude-opus-5-6', res: 'auto', edge: 3 }
export interface Toast { id: number; t: string; s?: string; k: 'xp' | 'ach' | 'quest' | 'info' }
export interface State {
  load: { f: number; t: string; err?: string }; screen: 'loading' | 'title' | 'play'; page: PageId | null; panel: Panel | null; prompt: string | null; zone: Zone | null; banner: number; toasts: Toast[]; fps: number; rw: number; rh: number; tod: number; locked: boolean; paused: boolean; sitting: boolean; touch: boolean; set: Settings; save: Save; quality: Quality; fade: boolean
  up(p: Partial<State>): void; opt(p: Partial<Settings>): void; mut(f: (s: Save) => void): void; reset(): void; toast(k: Toast['k'], t: string, s?: string): void
}
let tid = 1, wt = 0
export const useGame = create<State>((set, g) => ({
  load: { f: 0, t: 'Memulai' }, screen: 'loading', page: null, panel: null, prompt: null, zone: null, banner: 0, toasts: [], fps: 60, rw: 0, rh: 0, tod: 17.25, locked: false, paused: false, sitting: false, touch: typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches, set: get(SKEY, DEF), save: get(KEY, blank()), quality: 'high', fade: false,
  up: (p) => set(p), opt: (p) => { const s = { ...g().set, ...p }; set({ set: s }); try { localStorage.setItem(SKEY, JSON.stringify(s)) } catch { /* private mode */ } },
  mut: (f) => { const s = structuredClone(g().save); f(s); set({ save: s }); clearTimeout(wt); wt = window.setTimeout(persist, 400) },
  reset: () => { const s = blank(); s.started = true; set({ save: s }); persist() },
  toast: (k, t, s) => { const id = tid++; set({ toasts: [...g().toasts.slice(-3), { id, t, s, k }] }); setTimeout(() => set({ toasts: g().toasts.filter((x) => x.id !== id) }), 4200) },
}))
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(useGame.getState().save)) } catch { /* private mode */ } }
export const levelOf = (xp: number) => Math.floor((1 + Math.sqrt(1 + (8 * xp) / 150)) / 2)
export const xpFor = (l: number) => (150 * l * (l - 1)) / 2
export const RANK = ['Mahasiswa Baru', 'Mahasiswa Praklinik', 'Asisten Lab', 'Mahasiswa Senior', 'Dokter Muda', 'Dokter Muda Senior', 'Kandidat Dokter', 'Dokter', 'Dokter Konsulen', 'Mentor MEDVERSE']
export const rankOf = (l: number) => RANK[Math.min(RANK.length - 1, l - 1)]
