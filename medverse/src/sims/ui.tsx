import { useState, type ReactNode } from 'react'
import { G } from '../game/game'
import { simDone } from '../game/progress'
import { useGame } from '../game/store'
import { Full } from '../ui/Full'
import { Bar, Btn, Choice, Fb, shuffle } from '../ui/kit'
/** Shell shared by all simulators. */
export function Sheet({ id, children, note, right }: { id: string; children: ReactNode; note?: ReactNode; right?: ReactNode }) { const s = G.I.sims.find((x) => x.id === id)!, b = useGame((q) => q.save.sims[id]); return <Full title={s.name} note={note ?? (b !== undefined ? `Skor terbaik ${b}` : 'Skor 60 untuk lulus')} right={right} on={() => G.close()}>{children}</Full> }
export const Split = ({ view, children }: { view: ReactNode; children: ReactNode }) => <div className="grid gap-6 @4xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"><div className="min-w-0">{view}</div><div className="min-w-0 space-y-4">{children}</div></div>
export interface Round { opts: string[]; ans: number; ok: string; q?: string }
/** A run of recognition rounds with immediate explanations. `view` paints the finding for round i. */
export function Rounds<T>({ id, make, view, ask, note, tip }: { id: string; make: () => T[]; view: (t: T, done: boolean) => ReactNode; ask: (t: T) => Round; note?: string; tip?: ReactNode }) {
  const [set, setSet] = useState(make), [i, setI] = useState(0), [r, setR] = useState(() => ask(set[0])), [pick, setPick] = useState<number | null>(null), [n, setN] = useState(0), [end, setEnd] = useState(false), name = G.I.sims.find((x) => x.id === id)!.name, sc = Math.round((n / set.length) * 100)
  const next = () => { if (i + 1 >= set.length) { setEnd(true); simDone(id, name, sc); return } setI(i + 1); setR(ask(set[i + 1])); setPick(null) }
  return <Sheet id={id} note={end ? undefined : note ?? `Kasus ${i + 1} dari ${set.length}`}>{end ? <Result sc={sc} text={`${n} dari ${set.length} dikenali dengan tepat.`} again={() => { const s = make(); setSet(s); setI(0); setR(ask(s[0])); setPick(null); setN(0); setEnd(false) }} /> : <Split view={view(set[i], pick !== null)}><Bar v={i + (pick !== null ? 1 : 0)} m={set.length} />{tip}<h3 className="text-lg font-semibold leading-snug">{r.q ?? 'Apa temuanmu?'}</h3><Choice key={i} opts={r.opts} ans={r.ans} pick={pick} on={(k) => { setPick(k); if (k === r.ans) setN(n + 1) }} />{pick !== null && <><Fb ok={pick === r.ans}>{r.ok}</Fb><Btn k="main" on={next}>{i + 1 >= set.length ? 'Lihat skor' : 'Berikutnya'}</Btn></>}</Split>}</Sheet>
}
export function Result({ sc, text, again, children }: { sc: number; text: string; again: () => void; children?: ReactNode }) { return <div className="max-w-xl py-4"><div className="tnum font-head text-7xl font-semibold tracking-tight">{sc}</div><p className="mt-2 text-lg">{sc >= 60 ? 'Lulus. ' : 'Belum lulus, batasnya 60. '}{text}</p>{children}<div className="mt-6 flex gap-2"><Btn k="main" on={again}>Ulangi</Btn><Btn on={() => G.close()}>Selesai</Btn></div></div> }
/** Right answer plus distractors, shuffled. */
export function quizOf(right: string, pool: string[], n = 4) { const o = shuffle([right, ...shuffle([...new Set(pool)].filter((x) => x !== right)).slice(0, n - 1)]); return { opts: o, ans: o.indexOf(right) } }
export const Box = ({ children, cls = '' }: { children: ReactNode; cls?: string }) => <div className={`overflow-hidden rounded-2xl bg-ink ${cls}`}>{children}</div>
