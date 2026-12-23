import { useState } from 'react'
import { block, type BlockId } from '../data/blocks'
import { QUIZ, type Q } from '../data/quiz'
import { quizDone } from '../game/progress'
import { G } from '../game/game'
import { useGame } from '../game/store'
import { Bar, Btn, Choice, Fb, shuffle } from './kit'
import { Full } from './Full'
type QQ = Q & { i: number }
const mix = (q: Q): Q => { const o = shuffle(q.o.map((t, i) => [t, i] as const)); return { ...q, o: o.map((x) => x[0]), a: o.findIndex((x) => x[1] === q.a) } }
export function QuizPanel({ id }: { id: BlockId }) {
  const B = block(id), make = () => { const m = useGame.getState().save.miss[id] ?? [], L = shuffle(QUIZ[id]).sort((a, b) => +m.includes(b.q) - +m.includes(a.q)).slice(0, 10); return shuffle(L).map((q, i) => ({ ...mix(q), i }) as QQ) }, [qs, setQs] = useState(make), [at, setAt] = useState(0), [pick, setPick] = useState<number | null>(null), [ok, setOk] = useState<boolean[]>([]), best = useGame((s) => s.save.quiz[id] ?? 0), q = qs[at], end = at >= qs.length, sc = Math.round((ok.filter(Boolean).length / qs.length) * 100)
  const next = () => { if (at + 1 >= qs.length) quizDone(id, B.name, Math.round((ok.filter(Boolean).length / qs.length) * 100), qs.filter((_, i) => !ok[i]).map((x) => x.q)); setAt(at + 1); setPick(null) }
  return <Full title={`Kuis ${B.name}`} note={end ? undefined : `Soal ${at + 1} dari ${qs.length}`} narrow on={() => G.close()}>{end ? <div><div className="tnum font-head text-7xl font-semibold tracking-tight">{sc}%</div><p className="mt-2 text-lg">{sc >= 70 ? 'Lulus. ' : 'Belum mencapai 70. '}{ok.filter(Boolean).length} dari {qs.length} benar.{best > sc ? ` Skor terbaikmu ${best}%.` : ''}</p>{ok.some((x) => !x) && <div className="mt-6 space-y-3"><h3 className="text-lg font-semibold">Perlu dibaca lagi</h3>{qs.filter((_, i) => !ok[i]).map((x) => <div key={x.q} className="rounded-lg bg-cream/6 px-4 py-3"><p className="text-[15px] font-medium">{x.q}</p><p className="mt-1 text-[15px] leading-relaxed text-sand">{x.o[x.a]}. {x.e}</p></div>)}</div>}<div className="mt-6 flex flex-wrap gap-2"><Btn k="main" on={() => { setQs(make()); setAt(0); setPick(null); setOk([]) }}>Ulangi kuis</Btn><Btn on={() => G.close()}>Selesai</Btn></div></div>
    : <div className="space-y-5"><Bar v={at + (pick !== null ? 1 : 0)} m={qs.length} /><h3 className="text-xl font-medium leading-snug sm:text-2xl">{q.q}</h3><Choice opts={q.o} ans={q.a} pick={pick} on={(i) => { setPick(i); setOk([...ok, i === q.a]) }} />{pick !== null && <><Fb ok={pick === q.a}>{q.e}</Fb><Btn k="main" on={next}>{at + 1 >= qs.length ? 'Lihat hasil' : 'Soal berikutnya'}</Btn></>}</div>}</Full>
}
