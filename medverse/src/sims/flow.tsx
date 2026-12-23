import { useState } from 'react'
import { FLOWS, type FlowId } from '../data/flows'
import { simDone } from '../game/progress'
import { G } from '../game/game'
import { Bar, Btn, Choice, Fb, shuffle, useOnce } from '../ui/kit'
import { ClinImg } from './img'
import { Result, Sheet } from './ui'
/** Guided examination: choose the right technique, see the finding, then interpret it. */
export function FlowSim({ id, flow }: { id: string; flow: FlowId }) {
  const F = FLOWS[flow], mk = () => F.steps.map((s) => ({ ...s, o: shuffle(s.o) })), [st, setSt] = useState(mk), [i, setI] = useState(0), [pick, setPick] = useState<number | null>(null), [n, setN] = useState(0), end = i >= st.length, s = st[i], sc = Math.round((n / st.length) * 100), name = useOnce(() => G.I.sims.find((x) => x.id === id)!.name)
  if (end) return <Sheet id={id}><Result sc={sc} text={F.done} again={() => { setSt(mk()); setI(0); setN(0); setPick(null) }} /></Sheet>
  return <Sheet id={id} note={`Langkah ${i + 1} dari ${st.length}`}><div className="grid gap-6 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]"><div><p className="text-lg leading-relaxed">{F.intro}</p><ol className="mt-5 space-y-2">{st.slice(0, i + (pick !== null ? 1 : 0)).map((x, k) => x.find && <li key={k} className="text-[15px] leading-relaxed"><span className="text-sand">{x.t}: </span>{x.find}</li>)}</ol></div><div className="space-y-4"><Bar v={i + (pick !== null ? 1 : 0)} m={st.length} /><h3 className="text-xl font-semibold leading-snug">{s.q}</h3><Choice key={i} opts={s.o.map((x) => x.t)} ans={s.o.findIndex((x) => x.ok)} pick={pick} on={(k) => { setPick(k); if (s.o[k].ok) setN(n + 1) }} />{pick !== null && <>{!s.o[pick].ok && <Fb ok={false}>{s.o[pick].r}</Fb>}<Fb ok>{s.o.find((x) => x.ok)!.r}</Fb>{s.img && <ClinImg img={s.img} />}{s.find && <p className="rounded-lg bg-cream/8 px-4 py-3 text-[15px] leading-relaxed"><span className="font-semibold text-amber">Temuan. </span>{s.find}</p>}<Btn k="main" on={() => { if (i + 1 >= st.length) simDone(id, name, sc); setI(i + 1); setPick(null) }}>{i + 1 >= st.length ? 'Lihat skor' : 'Lanjut'}</Btn></>}</div></div></Sheet>
}
