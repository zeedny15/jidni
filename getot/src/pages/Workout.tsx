import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'framer-motion'
import { db, patchDay } from '../lib/db'
import { useSettings } from '../lib/hooks'
import { dateForDay, clampDay } from '../lib/dates'
import { EXERCISES, WARMUP, COOLDOWN, ruleForDay, sessionForDay, planFor, weekOfDay, getIntensity, type Prescription } from '../data/program'
import { formatLast, suggest, volumeOf } from '../lib/progression'
import { beep, keepAwake, notify, unlockAudio, vibrate } from '../lib/device'
import { Card, Check, Stepper } from '../components/ui'
import type { SetLog } from '../lib/types'

const Viewer = lazy(() => import('../three/Viewer'))

export default function Workout() {
  const { day: dayParam } = useParams()
  const day = clampDay(Number(dayParam) || 1)
  const nav = useNavigate()
  const s = useSettings()
  const ses = sessionForDay(day)
  const week = weekOfDay(day)
  const rule = ruleForDay(day)
  const date = s ? dateForDay(s.startDate, day) : ''
  const dayLog = useLiveQuery(() => db.days.get(day), [day])
  const dayLoaded = useLiveQuery(() => db.days.get(day).then(() => true), [day], false)
  const prevLog = useLiveQuery(() => db.days.get(day - 1), [day])
  const lowRecovery = (dayLog?.recovery ?? prevLog?.recovery ?? 5) <= 2
  const session = useLiveQuery(() => db.sessions.get(day), [day])
  const sets = useLiveQuery(() => db.sets.where('day').equals(day).toArray(), [day]) ?? []
  const prevSets = useLiveQuery(() => db.sets.where('day').below(day).toArray(), [day]) ?? []
  const [idx, setIdxState] = useState(0)
  const [phase, setPhase] = useState<'warmup' | 'train' | 'done'>('warmup')
  const [restEnd, setRestEndState] = useState<number | null>(null)
  // posisi latihan disimpan ke IndexedDB supaya tidak kembali ke awal saat aplikasi ditutup/di-refresh
  const setIdx = (i: number) => { setIdxState(i); void db.sessions.update(day, { idx: i }) }
  const setRestEnd = (n: number | null) => { setRestEndState(n); void db.sessions.update(day, { restEnd: n ?? 0 }) }
  const restored = useRef(false)
  useEffect(() => {
    if (!session || restored.current) return
    restored.current = true
    const firstOpen = ses.items.findIndex((it, i) => !(session.doneEx ?? []).includes(it.exerciseId) && sets.filter(x => x.exerciseId === it.exerciseId).length < planFor(it, i, week).sets)
    const i = session.idx ?? (firstOpen < 0 ? 0 : firstOpen)
    setIdxState(Math.min(Math.max(0, i), ses.items.length - 1))
    if (session.restEnd && session.restEnd > Date.now()) setRestEndState(session.restEnd)
  }, [session]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (session?.finishedAt) setPhase('done')
    else if (session) setPhase('train')
  }, [session?.day, session?.finishedAt]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase !== 'train') return
    void keepAwake(true)
    const onVis = () => { if (document.visibilityState === 'visible') void keepAwake(true) }
    document.addEventListener('visibilitychange', onVis)
    return () => { document.removeEventListener('visibilitychange', onVis); void keepAwake(false) }
  }, [phase])

  if (!ses.training) return (
    <div className="safe-top space-y-4">
      <h1 className="h-display text-3xl">{ses.name}</h1>
      <Card><p>Hari ini tidak ada latihan beban. Lakukan peregangan atau jalan santai 20-30 menit, tidur cukup, dan penuhi protein.</p></Card>
      <button className="btn-glass w-full" onClick={() => nav('/hari-ini')}>Kembali</button>
    </div>
  )

  const start = async () => {
    unlockAudio()
    await db.sessions.put({ day, sessionId: ses.id, startedAt: Date.now() })
    setPhase('train'); setIdx(0)
  }

  const finish = async () => {
    const all = await db.sets.where('day').equals(day).toArray()
    const prev = await db.sets.where('day').below(day).toArray()
    const prs: string[] = []
    for (const p of ses.items) {
      const mine = all.filter(x => x.exerciseId === p.exerciseId)
      if (!mine.length) continue
      const best = Math.max(...mine.map(x => x.weight * 1000 + x.reps))
      const old = prev.filter(x => x.exerciseId === p.exerciseId)
      const oldBest = old.length ? Math.max(...old.map(x => x.weight * 1000 + x.reps)) : -1
      if (old.length && best > oldBest) {
        const top = mine.reduce((a, b) => (b.weight * 1000 + b.reps > a.weight * 1000 + a.reps ? b : a))
        prs.push(`${EXERCISES[p.exerciseId].name}: ${EXERCISES[p.exerciseId].timed ? `${top.reps} dtk` : `${top.weight} kg × ${top.reps}`}`)
      }
    }
    const startedAt = session?.startedAt ?? Date.now()
    await db.sessions.put({ day, sessionId: ses.id, startedAt, finishedAt: Date.now(), volume: volumeOf(all), durationSec: Math.round((Date.now() - startedAt) / 1000), prs })
    await patchDay(day, date, d => ({ checks: { ...d.checks, workout: true } }))
    setPhase('done'); setRestEnd(null)
  }

  if (phase === 'warmup') return (
    <div className="safe-top space-y-4 land-cols">
      <header><TopBar title={`${ses.name} · Hari ${day}`} onBack={() => nav('/hari-ini')} /></header>
      <Card>
        <p className="label">Minggu {week} · {rule.phase}</p>
        <p className="mt-1 text-sm">RIR target <b>{rule.rir}</b> · Tempo: {rule.tempo}{rule.setDelta < 0 && ' · set dikurangi 1 dari target'}</p>
        {getIntensity() === 'intens' && <p className="mt-2 text-xs text-mute"><span className="chip-red mr-1">MODE INTENS</span>{week === 1 ? 'Set penuh sejak minggu 1.' : `+1 set di ${week === 2 ? '2' : '3'} gerakan pertama, istirahat isolasi lebih pendek.`}</p>}
      </Card>
      {lowRecovery && (
        <Card strong>
          <p className="font-semibold">Pemulihan tercatat rendah (≤2)</p>
          <p className="text-sm text-mute">Hari ini sisakan 1 repetisi lebih banyak (RIR +1) dan boleh kurangi 1 set di tiap gerakan. Memaksa saat tubuh belum pulih justru menghambat target 21 hari.</p>
        </Card>
      )}
      <WarmupGuide loaded={dayLoaded} done={WARMUP.map((_, i) => !!dayLog?.warmup?.[i])} firstMove={ses.items[0].exerciseId} day={day}
        onToggle={(i, v) => void patchDay(day, date, d => { const a = [...(d.warmup ?? [])]; a[i] = v; return { warmup: a } })}
        onStart={start} />
      <Card>
        <h2 className="h-display mb-2 text-xl">Hari ini</h2>
        <ol className="space-y-1 text-sm">
          {ses.items.map((p, i) => {
            const ok = sets.filter(x => x.exerciseId === p.exerciseId).length >= planFor(p, i, week).sets
            return <li key={i} className="flex items-center justify-between gap-2"><span className="flex items-center gap-2"><Check on={ok} small />{i + 1}. {EXERCISES[p.exerciseId].name}</span><span className="text-mute">{planFor(p, i, week).sets} × {repText(p)}</span></li>
          })}
        </ol>
      </Card>
      <motion.button whileTap={{ scale: .97 }} className="btn-red h-20 w-full text-[26px] h-display tracking-wider" onClick={start}>MULAI LATIHAN</motion.button>
      <p className="text-center text-xs text-mute">Layar akan tetap menyala selama latihan.</p>
    </div>
  )

  if (phase === 'done') return <Summary day={day} onHome={() => nav('/hari-ini')} onReopen={async () => { await db.sessions.update(day, { finishedAt: undefined }); setPhase('train') }} />

  const p = ses.items[idx]
  return (
    <div className="safe-top space-y-3">
      <TopBar title={`${idx + 1}/${ses.items.length} · ${ses.name}`} onBack={() => nav('/hari-ini')} />
      <div className="flex gap-1" aria-hidden>
        {ses.items.map((it, i) => {
          const done = sets.filter(x => x.exerciseId === it.exerciseId).length >= planFor(it, i, week).sets || !!session?.doneEx?.includes(it.exerciseId)
          return <button key={i} onClick={() => setIdx(i)} className={`h-1.5 flex-1 rounded-full ${i === idx ? 'bg-white' : done ? 'bg-red' : 'bg-white/15'}`} tabIndex={-1} />
        })}
      </div>
      <ExerciseScreen key={`${idx}-${p.exerciseId}`} p={p} idx={idx} day={day} week={week}
        sets={sets.filter(x => x.exerciseId === p.exerciseId)} prev={prevSets.filter(x => x.exerciseId === p.exerciseId)}
        onSetDone={() => setRestEnd(Date.now() + planFor(p, idx, week).restSec * 1000)} />
      {(() => {
        const curDone = sets.filter(x => x.exerciseId === p.exerciseId).length >= planFor(p, idx, week).sets || !!session?.doneEx?.includes(p.exerciseId)
        const last = idx === ses.items.length - 1
        const go = () => {
          setRestEnd(null)
          if (!curDone) void db.sessions.update(day, { doneEx: [...(session?.doneEx ?? []), p.exerciseId] })
          if (last) void finish(); else { setIdx(idx + 1); window.scrollTo({ top: 0, behavior: 'smooth' }) }
        }
        return (
          <div className="space-y-2">
            <button className={`${curDone ? 'btn-red' : 'btn-glass'} flex min-h-[64px] w-full items-center justify-center gap-3 text-left`} onClick={go}>
              <Check on={curDone} />
              <span className="font-semibold">{last ? 'Selesai sesi' : `${curDone ? 'Gerakan selesai' : 'Tandai selesai'} · lanjut ke ${EXERCISES[ses.items[idx + 1].exerciseId].name}`}</span>
            </button>
            {!curDone && <p className="px-1 text-center text-xs text-mute">Centang otomatis menyala merah setelah target set tercapai.</p>}
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-glass" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>‹ Sebelumnya</button>
              <button className="btn-glass" disabled={last} onClick={() => setIdx(idx + 1)}>Lewati ›</button>
            </div>
          </div>
        )
      })()}
      <p className="px-1 text-xs text-mute">{COOLDOWN}</p>
      <AnimatePresence>{restEnd && <RestTimer end={restEnd} setEnd={setRestEnd} />}</AnimatePresence>
    </div>
  )
}

function WarmupGuide({ loaded, done, firstMove, day, onToggle, onStart }: { loaded: boolean; done: boolean[]; firstMove: string; day: number; onToggle: (i: number, v: boolean) => void; onStart: () => void }) {
  const firstOpen = () => { const i = done.findIndex(d => !d); return i < 0 ? WARMUP.length : i }
  const [cur, setCur] = useState(firstOpen)
  // data tersimpan dimuat async: lompat ke langkah pertama yang belum dicentang setelah termuat
  const synced = useRef(false)
  useEffect(() => { if (loaded && !synced.current) { synced.current = true; setCur(firstOpen()) } }, [loaded]) // eslint-disable-line react-hooks/exhaustive-deps
  const top = useRef<HTMLDivElement>(null)
  const allDone = done.every(Boolean)
  const step = WARMUP[Math.min(cur, WARMUP.length - 1)]
  const moveId = step.moveId ?? firstMove
  const select = (i: number) => { setCur(i); top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  const next = () => {
    onToggle(cur, true)
    const after = done.map((d, i) => d || i === cur)
    const n = after.findIndex((d, i) => !d && i > cur)
    const n2 = n >= 0 ? n : after.findIndex(d => !d)
    select(n2 >= 0 ? n2 : WARMUP.length)
  }
  const showing = cur < WARMUP.length
  return (
    <>
      <div ref={top} className="scroll-mt-3">
        {showing ? (
          <Card className="!p-0 overflow-hidden">
            <div className="relative h-[330px] w-full land:h-[min(60vh,500px)] land:min-h-[230px]">
              <Suspense fallback={<div className="grid h-full place-items-center text-mute">Memuat 3D…</div>}>
                <Viewer exerciseId={moveId} compact day={day} />
              </Suspense>
              <div className="pointer-events-none absolute left-3 right-3 top-3 flex flex-wrap gap-1">
                <span className="chip-red">PEMANASAN {cur + 1}/{WARMUP.length}</span>
                <span className="chip">animasi pengganti</span>
              </div>
            </div>
            <div className="p-4">
              <p className="label">{step.moveId ? EXERCISES[moveId].name : `Set ringan · ${EXERCISES[moveId].name}`}</p>
              <h2 className="h-display text-[26px] leading-tight">{step.label}</h2>
              <ol className="mt-2 space-y-1 text-sm">
                {step.cues.map((c, i) => <li key={c} className="flex gap-2"><span className="num text-red">{i + 1}</span><span>{c}</span></li>)}
              </ol>
              {step.timerSec && <WarmTimer key={cur} sec={step.timerSec} />}
              <button className="btn-red mt-4 flex min-h-[60px] w-full items-center justify-center gap-3" onClick={next}>
                <Check on={done[cur]} />
                <span className="font-semibold">{cur === WARMUP.length - 1 ? 'Selesai, siap latihan' : `Selesai · lanjut ke langkah ${cur + 2}`}</span>
              </button>
            </div>
          </Card>
        ) : (
          <Card strong>
            <p className="label">Pemanasan</p>
            <h2 className="h-display text-[28px]">{allDone ? 'Semua langkah selesai 🔥' : 'Langkah tersisa'}</h2>
            <p className="text-sm text-mute">{allDone ? 'Badan sudah panas. Tekan MULAI LATIHAN untuk gerakan pertama.' : 'Ketuk langkah yang belum dicentang untuk melihat visualnya.'}</p>
            {allDone && <button className="btn-red mt-3 h-14 w-full h-display text-xl tracking-wider" onClick={onStart}>MULAI LATIHAN</button>}
          </Card>
        )}
      </div>
      <Card>
        <h2 className="h-display mb-2 text-xl">Pemanasan 8-10 menit</h2>
        <ul className="space-y-1">
          {WARMUP.map((w, i) => (
            <li key={w.label} className={`flex items-center gap-1 rounded-2xl ${i === cur ? 'bg-white/[.06]' : ''}`}>
              <button className="grid h-12 w-12 shrink-0 place-items-center" aria-pressed={done[i]} aria-label={`Centang: ${w.label}`} onClick={() => onToggle(i, !done[i])}><Check on={done[i]} /></button>
              <button className="flex min-h-[48px] flex-1 items-center justify-between gap-2 pr-3 text-left" onClick={() => select(i)} aria-current={i === cur ? 'step' : undefined}>
                <span className={done[i] ? 'text-mute line-through decoration-red' : ''}>{w.label}</span>
                <span className="text-xs text-mute">{i === cur ? 'dilihat' : 'lihat ›'}</span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}

function WarmTimer({ sec }: { sec: number }) {
  const [end, setEnd] = useState<number | null>(null)
  const [now, setNow] = useState(Date.now())
  useEffect(() => { if (!end) return; const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t) }, [end])
  const left = end ? Math.max(0, Math.ceil((end - now) / 1000)) : sec
  const fired = useRef(false)
  useEffect(() => { if (end && left === 0 && !fired.current) { fired.current = true; beep(3, 990); vibrate([300, 120, 300]) } }, [left, end])
  return (
    <div className="mt-3 flex items-center gap-3 rounded-2xl bg-white/5 p-2 pl-4" role="timer" aria-live="polite">
      <span className="num flex-1 text-3xl">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>
      {end && left > 0
        ? <button className="btn-glass !h-12" onClick={() => setEnd(null)}>Reset</button>
        : <button className="btn-glass !h-12" onClick={() => { unlockAudio(); fired.current = false; setNow(Date.now()); setEnd(Date.now() + sec * 1000) }}>{left === 0 ? 'Ulang' : 'Mulai timer'}</button>}
    </div>
  )
}

const repText = (p: Prescription) => {
  const ex = EXERCISES[p.exerciseId]
  const r = p.repMin === p.repMax ? `${p.repMin}` : `${p.repMin}-${p.repMax}`
  return `${r}${ex.timed ? ' dtk' : ''}${ex.perSide ? '/sisi' : ''}`
}

function TopBar({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="flex items-center gap-3">
      <button className="btn-glass !h-12 !w-12 !p-0 text-xl" onClick={onBack} aria-label="Kembali ke Hari Ini">‹</button>
      <p className="h-display flex-1 text-lg tracking-wider">{title}</p>
    </div>
  )
}

function ExerciseScreen({ p, idx, day, week, sets, prev, onSetDone }: { p: Prescription; idx: number; day: number; week: 1 | 2 | 3; sets: SetLog[]; prev: SetLog[]; onSetDone: () => void }) {
  const ex = EXERCISES[p.exerciseId]
  const rule = ruleForDay(day)
  const plan = planFor(p, idx, week)
  const target = plan.sets
  const rirShort = rule.rir.split(' ')[0]
  // data minggu lalu: utamakan hari-7, bila tidak ada pakai sesi terakhir
  const last = useMemo(() => {
    if (!prev.length) return []
    const wk = prev.filter(x => x.day === day - 7)
    if (wk.length) return wk
    const maxDay = Math.max(...prev.map(x => x.day))
    return prev.filter(x => x.day === maxDay)
  }, [prev, day])
  const sug = suggest(p, last, week, ex.timed)
  const lastSet = sets.length ? sets.reduce((a, b) => (b.setNo > a.setNo ? b : a)) : null
  const [weight, setWeight] = useState(lastSet?.weight ?? sug.load ?? p.loadMin ?? 0)
  const [reps, setReps] = useState(lastSet?.reps ?? p.repMax)
  const [rir, setRir] = useState(lastSet?.rir ?? rule.rirMin)
  const [showTech, setShowTech] = useState(false)

  const saveSet = async () => {
    unlockAudio()
    await db.sets.add({ day, exerciseId: p.exerciseId, setNo: sets.length + 1, weight: ex.dumbbells ? weight : 0, reps, rir, ts: Date.now() })
    vibrate(60)
    if (sets.length + 1 <= target) onSetDone()
  }

  return (
    <div className="space-y-3 land:grid land:grid-cols-2 land:items-start land:gap-3 land:space-y-0">
      <Card className="!p-0 overflow-hidden land:sticky land:top-3">
        <div className="relative h-[340px] w-full land:h-[min(62vh,520px)] land:min-h-[230px]">
          <Suspense fallback={<div className="grid h-full place-items-center text-mute">Memuat 3D…</div>}>
            <Viewer exerciseId={ex.id} compact />
          </Suspense>
          <div className="pointer-events-none absolute left-3 top-3 right-3 flex flex-wrap gap-1">
            {ex.perSide && <span className="chip">per sisi</span>}
            <span className="chip">istirahat {plan.restSec} dtk</span>{plan.bonus && <span className="chip-red">+1 set intens</span>}
          </div>
        </div>
        <div className="p-4">
          <h1 className="h-display text-[30px]">{ex.name}</h1>
          <p className="text-sm text-mute">{ex.primary}</p>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-white/5 p-2"><p className="label">Target</p><p className="num text-2xl">{target}×{repText(p)}</p></div>
            <div className="rounded-2xl bg-white/5 p-2"><p className="label">RIR</p><p className="num text-2xl">{rirShort}</p></div>
            <div className="rounded-2xl bg-white/5 p-2"><p className="label">Beban awal</p><p className="num text-2xl">{p.loadMin != null ? `${p.loadMin}-${p.loadMax}` : '—'}</p></div>
          </div>
          <p className="mt-2 text-xs text-mute">Tempo: {rule.tempo}{p.loadMin != null && ' · kg per tangan'}</p>
        </div>
      </Card>

      <div className="space-y-3">
      <Card>
        <p className="text-sm"><span className="text-mute">Terakhir: </span>{last.length ? <b>{formatLast(last, ex.timed)}</b> : 'belum ada data'}</p>
        <p className={`mt-1 text-sm ${sug.kind === 'naik' ? 'text-white' : 'text-mute'}`}>{sug.kind === 'naik' && <span className="chip-red mr-2">NAIK</span>}{sug.text}</p>
        <button className="mt-2 text-sm font-semibold underline decoration-red underline-offset-4" onClick={() => setShowTech(!showTech)} aria-expanded={showTech}>{showTech ? 'Sembunyikan teknik' : 'Teknik & kesalahan umum'}</button>
        {showTech && (
          <div className="mt-2 grid gap-3 text-sm">
            <div><p className="label">Teknik</p><ul className="list-disc pl-5">{ex.technique.map(t => <li key={t}>{t}</li>)}</ul></div>
            <div><p className="label">Kesalahan umum</p><ul className="list-disc pl-5 marker:text-red">{ex.mistakes.map(t => <li key={t}>{t}</li>)}</ul></div>
          </div>
        )}
      </Card>

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="h-display text-xl">Set {Math.min(sets.length + 1, 99)} <span className="text-mute">/ {target}</span></h2>
          {sets.length >= target && <span className="chip-red">Target set tercapai</span>}
        </div>
        <div className={`grid gap-3 ${ex.dumbbells ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {ex.dumbbells > 0 && <Stepper label="Beban" unit="kg per tangan" value={weight} step={0.5} min={0} max={40} onChange={setWeight} />}
          <Stepper label={ex.timed ? 'Detik' : 'Repetisi'} unit={ex.timed ? 'detik bertahan' : 'berhasil'} value={reps} step={ex.timed ? 5 : 1} min={0} max={ex.timed ? 300 : 50} onChange={setReps} />
        </div>
        <p className="label mt-3">RIR (sisa repetisi)</p>
        <div className="mt-1 flex gap-2" role="radiogroup" aria-label="RIR">
          {[0, 1, 2, 3, 4].map(n => (
            <button key={n} role="radio" aria-checked={rir === n} onClick={() => setRir(n)} className={`num h-12 flex-1 rounded-2xl text-xl ${rir === n ? 'bg-white text-black' : 'bg-white/5 text-mute'}`}>{n}</button>
          ))}
        </div>
        <motion.button whileTap={{ scale: .97 }} className="btn-red mt-4 h-16 w-full text-xl tracking-wide h-display" onClick={saveSet}>SET SELESAI</motion.button>
        {sets.length > 0 && (
          <ul className="mt-3 space-y-1">
            {[...sets].sort((a, b) => a.setNo - b.setNo).map(x => (
              <li key={x.id} className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-sm">
                <span><b className="num mr-2 text-lg">#{x.setNo}</b>{ex.dumbbells ? `${x.weight} kg × ` : ''}{x.reps}{ex.timed ? ' dtk' : ''} · RIR {x.rir}</span>
                <button className="h-10 px-2 text-mute" onClick={() => x.id && db.sets.delete(x.id)} aria-label={`Hapus set ${x.setNo}`}>Hapus</button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      </div>
    </div>
  )
}

function RestTimer({ end, setEnd }: { end: number; setEnd: (n: number | null) => void }) {
  const [now, setNow] = useState(Date.now())
  const fired = useRef(false)
  const total = useRef(end - Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(t) }, [])
  const left = Math.max(0, Math.ceil((end - now) / 1000))
  useEffect(() => {
    if (left <= 3 && left > 0) beep(1, 660)
    if (left === 0 && !fired.current) {
      fired.current = true
      beep(3, 990); vibrate([300, 120, 300, 120, 300])
      if (document.visibilityState !== 'visible') void notify('Istirahat selesai', 'Saatnya set berikutnya 💪', 'rest')
      setTimeout(() => setEnd(null), 1200)
    }
  }, [left, setEnd])
  const pct = Math.max(0, Math.min(1, (end - now) / Math.max(1, total.current)))
  const mm = Math.floor(left / 60), ss = left % 60
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-black/85 px-6 backdrop-blur-xl" role="timer" aria-live="polite" aria-label={`Istirahat ${left} detik`}>
      <p className="label tracking-[.3em]">ISTIRAHAT</p>
      <p className="num text-[120px] leading-none">{mm}:{String(ss).padStart(2, '0')}</p>
      <div className="h-2 w-full max-w-[320px] overflow-hidden rounded-full bg-white/10"><div className="h-full bg-red" style={{ width: `${pct * 100}%` }} /></div>
      <div className="grid w-full max-w-[320px] grid-cols-2 gap-3">
        <button className="btn-glass" onClick={() => { total.current += 15000; setEnd(end + 15000) }}>+15 detik</button>
        <button className="btn-red" onClick={() => setEnd(null)}>Lewati</button>
      </div>
    </motion.div>
  )
}

function Summary({ day, onHome, onReopen }: { day: number; onHome: () => void; onReopen: () => void }) {
  const sess = useLiveQuery(() => db.sessions.get(day), [day])
  const sets = useLiveQuery(() => db.sets.where('day').equals(day).toArray(), [day]) ?? []
  if (!sess) return null
  const dur = sess.durationSec ?? 0
  return (
    <div className="safe-top space-y-4">
      <p className="label tracking-[.3em]">SESI SELESAI</p>
      <h1 className="h-display text-[44px]">Kerja bagus.</h1>
      <Card className="grid grid-cols-3 gap-3 text-center">
        <div><p className="label">Volume</p><p className="num text-3xl">{Math.round(sess.volume ?? 0).toLocaleString('id-ID')}</p><p className="text-xs text-mute">kg</p></div>
        <div><p className="label">Durasi</p><p className="num text-3xl">{Math.floor(dur / 60)}</p><p className="text-xs text-mute">menit</p></div>
        <div><p className="label">Set</p><p className="num text-3xl">{sets.length}</p><p className="text-xs text-mute">total</p></div>
      </Card>
      <Card>
        <h2 className="h-display mb-2 text-xl">Rekor baru</h2>
        {sess.prs?.length ? <ul className="space-y-1">{sess.prs.map(x => <li key={x} className="flex gap-2"><span className="text-red" aria-hidden>★</span>{x}</li>)}</ul> : <p className="text-sm text-mute">Belum ada rekor baru (atau ini sesi pertama untuk gerakan ini).</p>}
      </Card>
      <p className="text-sm text-mute">Jangan lupa whey 30-60 menit setelah latihan dan pendinginan 5 menit.</p>
      <button className="btn-red w-full" onClick={onHome}>Kembali ke Hari Ini</button>
      <button className="btn-glass w-full" onClick={onReopen}>Buka lagi sesi ini</button>
    </div>
  )
}
