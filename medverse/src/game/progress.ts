import { ACH, CARDS, CHAPTERS, SIDE, dailies, type Chapter, type Obj } from '../data/missions'
import { OUTFITS } from '../engine/avatar'
import { levelOf, today, useGame, type Save } from './store'
let sound: (k: 'xp' | 'quest' | 'ok') => void = () => {}
export const setProgressSound = (f: typeof sound) => { sound = f }
const st = () => useGame.getState()
export function award(xp: number, why: string) {
  const l0 = levelOf(st().save.xp); st().mut((s) => { s.xp += xp }); const l1 = levelOf(st().save.xp); st().toast('xp', `+${xp} XP`, why); sound('xp')
  if (l1 > l0) { const u = Object.values(OUTFITS).filter((o) => o.unlock > l0 && o.unlock <= l1).map((o) => o.name); st().toast('ach', `Level ${l1}`, u.length ? `Outfit baru terbuka: ${u.join(', ')}` : 'Pengetahuanmu bertambah'); sound('quest') }
}
export const chapterOf = (s: Save): Chapter | null => CHAPTERS.find((c) => !s.claimed.includes('ch' + c.n)) ?? null
export const doneObj = (o: Obj, s: Save) => { const [a, b] = o.n(s); return a >= b }
/** What the compass points at: the pinned side mission if there is one, else the first open chapter objective. */
export function current(s: Save, pin: string | null): { o: Obj; from: string } | null {
  if (pin) { const q = SIDE.find((x) => x.id === pin); if (q && !doneObj(q, s)) return { o: q, from: 'Misi sampingan' } } const c = chapterOf(s); if (!c) return null; const o = c.obj.find((x) => !doneObj(x, s)); return o ? { o, from: `Chapter ${c.n}. ${c.title}` } : null
}
export function tick(k: string, n = 1) { st().mut((s) => { if (s.day.d !== today()) s.day = { d: today(), c: {}, done: [] }; s.day.c[k] = (s.day.c[k] ?? 0) + n }) }
let busy = false
/** Settle everything that the present save has earned. Safe to call often. */
export function check() {
  if (busy) return; busy = true
  try {
    for (;;) { const c = chapterOf(st().save); if (!c || !c.obj.every((o) => doneObj(o, st().save))) break; st().mut((s) => { s.claimed.push('ch' + c.n) }); award(c.xp, `Chapter ${c.n} selesai: ${c.title}`); const nx = chapterOf(st().save); st().toast('quest', nx ? `Chapter ${nx.n}. ${nx.title}` : 'Semua chapter selesai', nx ? nx.intro : 'Selamat, Dokter. Kampus tetap terbuka untuk dijelajahi.'); sound('quest') }
    for (const q of SIDE) if (!st().save.claimed.includes('side-' + q.id) && doneObj(q, st().save)) { st().mut((s) => { s.claimed.push('side-' + q.id) }); award(80, 'Misi sampingan selesai: ' + q.t.split(':')[0]) }
    const d = st().save.day; if (d.d === today()) for (const q of dailies(today())) if ((d.c[q.id] ?? 0) >= q.m && !d.done.includes(q.id)) { st().mut((s) => { s.day.done.push(q.id) }); award(40, 'Target harian: ' + q.t) }
    for (const a of ACH) { if (st().save.ach.includes(a.id)) continue; const [x, y] = a.n(st().save); if (x >= y) { st().mut((s) => { s.ach.push(a.id) }); st().toast('ach', a.t, a.d); sound('quest') } }
  } finally { busy = false }
}
export const seePart = (b: string, id: string) => { if (st().save.parts[b]?.includes(id)) return; st().mut((s) => { (s.parts[b] ??= []).push(id) }); tick('part'); st().mut((s) => { s.xp += 3 }); check() }
export function simDone(id: string, name: string, score: number) { const o = st().save.sims[id] ?? 0; st().mut((s) => { s.sims[id] = Math.max(o, score) }); if (score >= 60) tick('sim'); const g = Math.round((Math.max(score, o) - o) * 0.6 + (score >= 60 ? 10 : 4)); award(g, `${name}: skor ${score}`); check() }
export function quizDone(b: string, name: string, score: number, wrong: string[]) { const o = st().save.quiz[b] ?? 0; st().mut((s) => { s.quiz[b] = Math.max(o, score); s.miss[b] = wrong }); tick('quiz'); award(Math.round((Math.max(score, o) - o) * 0.8 + 10), `Kuis ${name}: ${score}%`); check() }
export function caseDone(id: string, title: string, score: number) { const o = st().save.cases[id]; st().mut((s) => { s.cases[id] = { score: Math.max(o?.score ?? 0, score), n: (o?.n ?? 0) + 1 } }); tick('case'); award(Math.round(Math.max(0, score - (o?.score ?? 0)) * 1.0 + 15), `Kasus "${title}": skor ${score}`); check() }
export function examDone(k: 'osce' | 'soca', score: number) { const o = st().save[k]; st().mut((s) => { s[k] = Math.max(o, score) }); award(Math.round(Math.max(0, score - o) * 1.5 + 20), `${k.toUpperCase()}: skor ${score}`); check() }
export function readTopic(b: string, t: string) { const k = b + ':' + t; if (st().save.read.includes(k)) return; st().mut((s) => { s.read.push(k); s.xp += 4 }); tick('read'); check() }
export function takeCard(id: string) { if (st().save.cards.includes(id)) return; const c = CARDS.find((x) => x.id === id)!; st().mut((s) => { s.cards.push(id) }); award(25, 'Kartu pengetahuan: ' + c.t); check() }
export function flag(k: string) { if (st().save.flags[k]) return; st().mut((s) => { s.flags[k] = true }); check() }
