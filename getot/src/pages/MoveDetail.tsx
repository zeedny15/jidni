import { lazy, Suspense, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { EXERCISES, MUSCLE_LABEL } from '../data/program'
import { Card } from '../components/ui'

const Viewer = lazy(() => import('../three/Viewer'))

export default function MoveDetail() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const ex = EXERCISES[id]
  const [speed, setSpeed] = useState(1)
  const [replay, setReplay] = useState(0)
  if (!ex) return <p className="safe-top p-6">Gerakan tidak ditemukan.</p>
  return (
    <div className="safe-top space-y-3 land:grid land:grid-cols-[1.4fr_1fr] land:items-start land:gap-3 land:space-y-0">
      <div className="flex items-center gap-3 land:col-span-2">
        <button className="btn-glass !h-12 !w-12 !p-0 text-xl" onClick={() => nav(-1)} aria-label="Kembali">‹</button>
        <h1 className="h-display flex-1 text-[28px] leading-none">{ex.name}</h1>
      </div>
      <Card className="!p-0 overflow-hidden land:row-span-2">
        <div className="h-[420px] land:h-[68vh]">
          <Suspense fallback={<div className="grid h-full place-items-center text-mute">Memuat 3D…</div>}>
            <Viewer exerciseId={ex.id} speed={speed} replayKey={replay} />
          </Suspense>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-white/10 p-3">
          <button className="btn-glass" onClick={() => setReplay(r => r + 1)}>↺ Putar ulang</button>
          <div className="ml-auto flex rounded-full bg-white/5 p-1" role="radiogroup" aria-label="Kecepatan">
            {[{ v: 0.5, l: 'Lambat' }, { v: 1, l: 'Normal' }].map(o => (
              <button key={o.v} role="radio" aria-checked={speed === o.v} onClick={() => setSpeed(o.v)} className={`min-h-[44px] rounded-full px-4 text-sm font-semibold ${speed === o.v ? 'bg-white text-black' : 'text-mute'}`}>{o.l}</button>
            ))}
          </div>
        </div>
        <p className="px-3 pb-3 text-xs text-mute">Geser untuk memutar, cubit untuk zoom. Model: manekin anatomi prosedural (animasi pengganti, bukan motion-capture).</p>
      </Card>
      <Card>
        <p className="label">Otot target (merah)</p>
        <div className="mt-2 flex flex-wrap gap-2">{ex.muscles.map(m => <span key={m} className="chip-red">{MUSCLE_LABEL[m]}</span>)}</div>
        <p className="mt-2 text-sm text-mute">{ex.primary}</p>
      </Card>
      <Card>
        <p className="label">Teknik</p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{ex.technique.map(t => <li key={t}>{t}</li>)}</ul>
        <p className="label mt-3">Kesalahan umum</p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm marker:text-red">{ex.mistakes.map(t => <li key={t}>{t}</li>)}</ul>
      </Card>
    </div>
  )
}
