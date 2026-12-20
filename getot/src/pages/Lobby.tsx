import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db'
import { useSettings, useToday } from '../lib/hooks'
import { dayProgress, streak } from '../lib/checklist'
import { PROGRAM_DAYS, ruleForDay, sessionForDay } from '../data/program'

const Viewer = lazy(() => import('../three/Viewer'))

/** Layar pembuka: avatar 3D pengguna + status hari ini, lalu masuk ke aplikasi. */
export default function Lobby() {
  const s = useSettings()
  const today = useToday(s)
  const logs = useLiveQuery(() => db.days.toArray(), []) ?? []
  const day = today.day
  const ses = sessionForDay(day)
  const rule = ruleForDay(day)
  const pctByDay = s ? Object.fromEntries(logs.map(l => [l.day, dayProgress(l.day, l, s).pct])) : {}
  const pct = s ? dayProgress(day, logs.find(l => l.day === day), s).pct : 0
  const st = streak(day, pctByDay)
  const started = today.raw >= 1
  const finished = today.raw > PROGRAM_DAYS

  return (
    <div className="safe-top flex min-h-[100dvh] flex-col gap-3 land:grid land:grid-cols-[1.25fr_1fr] land:items-center land:gap-6">
      <header className="flex items-center justify-between land:col-span-2">
        <p className="flex items-center gap-2"><span className="h-5 w-1.5 rounded-full bg-red" aria-hidden /><span className="h-display text-xl tracking-[.25em]">JIDNI GETOT</span></p>
        {st > 0 && <span className="chip-red">🔥 {st} hari</span>}
      </header>

      <div className="glass relative h-[58dvh] min-h-[320px] overflow-hidden rounded-[32px] land:h-[78dvh]">
        <Suspense fallback={<div className="grid h-full place-items-center text-mute">Memuat avatar…</div>}>
          <Viewer exerciseId="lobby" />
        </Suspense>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-4 pt-16">
          <p className="label">Avatar kamu</p>
          <p className="text-xs text-mute">Geser untuk memutar · dibuat dari videomu (perkiraan, bukan scan)</p>
        </div>
      </div>

      <section className="space-y-3">
        <div className="glass-strong rounded-[28px] p-5">
          <p className="label">{finished ? 'Program selesai' : started ? `Minggu ${rule.week} · ${rule.phase}` : 'Program belum dimulai'}</p>
          <h1 className="h-display text-[44px] leading-none">HARI KE-{day}<span className="text-mute text-2xl"> / {PROGRAM_DAYS}</span></h1>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className={ses.training ? 'chip-red' : 'chip'}>{ses.name}</span>
            <span className="chip">checklist {Math.round(pct * 100)}%</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10" aria-hidden><div className="h-full bg-red transition-[width]" style={{ width: `${pct * 100}%` }} /></div>
        </div>
        <Link to="/hari-ini" className="btn-red h-16 w-full h-display text-2xl tracking-wider">MASUK</Link>
        {ses.training && started && !finished && (
          <Link to={`/latihan/${day}`} className="btn-glass w-full">Langsung ke latihan {ses.name} ›</Link>
        )}
        <Link to="/tanya" className="btn-glass w-full">🎙️ Tanya Gizi (suara) ›</Link>
      </section>
    </div>
  )
}
