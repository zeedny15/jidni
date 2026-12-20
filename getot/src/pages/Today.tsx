import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, patchDay, patchSettings } from '../lib/db'
import { useSettings, useToday } from '../lib/hooks'
import { checklistFor, dayProgress, isChecked, nutritionTotals, statusOf, streak, waterTargetGlasses, type CheckItem } from '../lib/checklist'
import { dateForDay, formatID } from '../lib/dates'
import { PROGRAM_DAYS, ruleForDay, sessionForDay, weekOfDay, TARGETS } from '../data/program'
import { MEALS } from '../data/menu'
import { WHEY, wheyGrams, wheyScoops } from '../data/whey'
import { Card, Check, Ring, Stat } from '../components/ui'
import type { DayLog, Settings } from '../lib/types'
import { StartTodayCard } from '../components/StartToday'

export default function Today() {
  const s = useSettings()
  const today = useToday(s)
  const [sel, setSel] = useState<number | null>(null)
  const day = sel ?? today.day
  const logs = useLiveQuery(() => db.days.toArray(), []) ?? []
  if (!s) return <p className="safe-top p-6 text-mute">Memuat…</p>
  const log = logs.find(l => l.day === day)
  return <TodayView s={s} day={day} todayDay={today.day} raw={today.raw} log={log} logs={logs} setSel={setSel} />
}

function TodayView({ s, day, todayDay, raw, log, logs, setSel }: { s: Settings; day: number; todayDay: number; raw: number; log?: DayLog; logs: DayLog[]; setSel: (n: number) => void }) {
  const nav = useNavigate()
  const ses = sessionForDay(day)
  const rule = ruleForDay(day)
  const date = dateForDay(s.startDate, day)
  const items = checklistFor(day, s)
  const prog = dayProgress(day, log, s)
  const nut = nutritionTotals(day, log?.checks ?? {}, s.whey, log?.foods)
  const pctByDay = useMemo(() => Object.fromEntries(logs.map(l => [l.day, dayProgress(l.day, l, s).pct])), [logs, s])
  const str = streak(Math.min(PROGRAM_DAYS, Math.max(1, raw)), pctByDay)
  const [open, setOpen] = useState<string | null>(null)

  const toggle = (id: CheckItem['id']) => patchDay(day, date, d => ({ checks: { ...d.checks, [id]: !d.checks[id] } }))
  const water = (delta: number) => patchDay(day, date, d => ({ water: Math.max(0, Math.min(20, d.water + delta)) }))
  const glasses = log?.water ?? 0
  const wTarget = waterTargetGlasses(s.glassMl)

  return (
    <div className="space-y-4 land-cols">
      <header className="safe-top px-1">
        <div className="flex items-center justify-between">
          <p className="h-display flex items-center gap-2 text-[15px] tracking-[.25em]"><span className="h-3 w-1.5 rounded-full bg-red shadow-[0_0_8px_rgba(225,6,0,.8)]" aria-hidden />JIDNI GETOT</p>
          {str > 0 && <span className="chip-red" aria-label={`Streak ${str} hari`}>🔥 {str} hari</span>}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <button className="btn-glass !h-12 !w-12 !p-0 text-xl" disabled={day <= 1} onClick={() => setSel(day - 1)} aria-label="Hari sebelumnya">‹</button>
          <div className="flex-1 text-center">
            <h1 className="h-display text-[40px]">Hari ke-{day}<span className="text-mute text-[22px]"> / 21</span></h1>
            <p className="text-sm text-mute">{formatID(date)}{day !== todayDay && ' · mengisi ulang'}</p>
          </div>
          <button className="btn-glass !h-12 !w-12 !p-0 text-xl" disabled={day >= PROGRAM_DAYS} onClick={() => setSel(day + 1)} aria-label="Hari berikutnya">›</button>
        </div>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <span className="chip">Minggu {weekOfDay(day)}</span>
          <span className="chip">{rule.phase}</span>
          <span className={ses.training ? 'chip-red' : 'chip'}>{ses.name}</span>
        </div>
      </header>

      {raw < 1 && <StartTodayCard s={s} compact />}
      {raw < 1 && (
        <Card className="text-center">
          <p className="text-sm text-mute">Program dimulai</p>
          <p className="h-display text-2xl">{formatID(s.startDate)}</p>
          <p className="mt-1 text-sm text-mute">Ubah tanggal mulai di Pengaturan bila perlu.</p>
        </Card>
      )}
      {!s.programStarted && (
        <Card strong>
          <p className="font-semibold">Siap mulai 21 hari?</p>
          <p className="text-sm text-mute">Reminder (kalender + notifikasi) baru aktif setelah kamu menekan tombol ini.</p>
          <Link to="/reminder" className="btn-red mt-3 w-full text-lg tracking-wide">MULAI PROGRAM</Link>
        </Card>
      )}

      <Card className="flex items-center gap-4">
        <Ring pct={prog.pct}>
          <span className="num text-[30px]">{Math.round(prog.pct * 100)}%</span>
          <span className="text-[11px] text-mute">{prog.done}/{prog.total} item</span>
        </Ring>
        <div className="grid flex-1 grid-cols-2 gap-3">
          <Stat label="Kalori" value={nut.kcal.toLocaleString('id-ID')} unit="kkal" />
          <Stat label="Protein" value={nut.protein.toLocaleString('id-ID')} unit="g" />
          <p className="col-span-2 text-xs text-mute">Target {TARGETS.kcalMin.toLocaleString('id-ID')}-{TARGETS.kcalMax.toLocaleString('id-ID')} kkal · protein {TARGETS.proteinMin}-{TARGETS.proteinMax} g</p>
          <Link to="/tanya" className="btn-glass col-span-2 !h-11 text-sm">🎙️ Lapor / tanya makanan</Link>
        </div>
      </Card>

      {(log?.foods?.length ?? 0) > 0 && (
        <Card>
          <div className="mb-2 flex items-center justify-between"><p className="label">Makanan yang kamu laporkan</p><Link to="/tanya" className="text-xs text-mute underline">Tanya Gizi</Link></div>
          <ul className="space-y-1.5 text-sm">
            {log!.foods!.map(f => (
              <li key={f.id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 flex-1">{f.label}<span className="text-mute"> · {f.kcal.toLocaleString('id-ID')} kkal · {f.protein.toLocaleString('id-ID')} g</span></span>
                <button className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/5 text-mute" aria-label={`Hapus ${f.label}`}
                  onClick={() => patchDay(day, date, d => ({ foods: (d.foods ?? []).filter(x => x.id !== f.id) }))}>×</button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-mute">Untuk waktu makan yang kamu laporkan, angka di atas memakai laporanmu, bukan menu program.</p>
        </Card>
      )}

      <Card>
        <div className="mb-2 flex items-center justify-between"><p className="label">21 hari</p><p className="label">titik merah = selesai (≥80%)</p></div>
        <ul className="grid grid-cols-7 gap-2">
          {Array.from({ length: PROGRAM_DAYS }, (_, i) => i + 1).map(d => {
            const st = statusOf(pctByDay[d] ?? 0)
            return (
              <li key={d}><button onClick={() => setSel(d)} aria-label={`Hari ${d}: ${st}`}
                className={`grid h-10 w-full place-items-center rounded-full text-xs font-semibold transition ${d === day ? 'ring-2 ring-white' : ''} ${st === 'selesai' ? 'bg-red text-white shadow-[0_0_10px_rgba(225,6,0,.55)]' : st === 'sebagian' ? 'border border-red text-white' : 'bg-white/5 text-mute'}`}>
                {d}
              </button></li>
            )
          })}
        </ul>
      </Card>

      {!s.infoWheySeen && (
        <Card strong>
          <p className="font-semibold">Info whey (sekali saja)</p>
          <p className="mt-1 text-sm text-mute">{WHEY.product}: sekitar <b className="text-white">25 g protein per 45 g bubuk</b>. Cek nomor izin edar BPOM di <span className="text-white">cekbpom.pom.go.id</span> sebelum dikonsumsi terus. Label tidak menyebut jumlah air, jadi 250 ml hanya titik awal; ikuti saran penyajian di kemasan bila ada.</p>
          <button className="btn-glass mt-3" onClick={() => patchSettings({ infoWheySeen: true })}>Mengerti</button>
        </Card>
      )}

      <section aria-label="Checklist harian" className="space-y-2">
        <h2 className="h-display px-1 text-xl">Checklist</h2>
        {items.map(it => {
          const on = isChecked(it, log, s.glassMl)
          if (it.id === 'water') return (
            <div key={it.id} className="glass flex items-center gap-3 p-3">
              <Check on={on} />
              <div className="flex-1">
                <p className="font-semibold">{it.label}</p>
                <p className="text-xs text-mute">{glasses} / {wTarget} gelas · {((glasses * s.glassMl) / 1000).toLocaleString('id-ID')} L dari 2,5-3 L</p>
                <div className="mt-2 flex gap-1" aria-hidden>{Array.from({ length: wTarget }, (_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i < glasses ? 'bg-red' : 'bg-white/10'}`} />)}</div>
              </div>
              <button className="btn-glass !h-12 !w-12 !p-0 text-xl" onClick={() => water(-1)} aria-label="Kurangi satu gelas">−</button>
              <button className="btn-red !h-12 !w-12 !p-0 text-xl" onClick={() => water(1)} aria-label="Tambah satu gelas">+</button>
            </div>
          )
          if (it.id === 'workout') return (
            <div key={it.id} className="glass p-3">
              <div className="flex items-center gap-3">
                <button onClick={() => toggle(it.id)} aria-pressed={on} className="flex flex-1 items-center gap-3 text-left">
                  <Check on={on} />
                  <span className="flex-1"><span className="block font-semibold">{it.label}</span><span className="text-xs text-mute">{it.time} · {ses.items.length} gerakan · RIR {rule.rir}</span></span>
                </button>
              </div>
              <button className="btn-red mt-3 w-full text-lg tracking-wide" onClick={() => nav(`/latihan/${day}`)}>{on ? 'LIHAT / ULANGI LATIHAN' : 'MULAI LATIHAN'}</button>
            </div>
          )
          const meal = it.meal ? MEALS[it.meal] : null
          const isOpen = open === it.id
          return (
            <div key={it.id} className="glass p-3">
              <div className="flex items-center gap-3">
                <button onClick={() => toggle(it.id)} aria-pressed={on} className="flex flex-1 items-center gap-3 text-left min-h-[48px]">
                  <Check on={on} />
                  <span className="flex-1">
                    <span className={`block font-semibold ${on ? 'text-mute line-through decoration-red decoration-2' : ''}`}>{it.label}</span>
                    <span className="text-xs text-mute">{[it.time, it.sub].filter(Boolean).join(' · ')}</span>
                  </span>
                </button>
                {(meal || it.id === 'whey') && (
                  <button className="h-12 w-12 rounded-full text-mute" onClick={() => setOpen(isOpen ? null : it.id)} aria-expanded={isOpen} aria-label={`Rincian ${it.label}`}>{isOpen ? '▴' : '▾'}</button>
                )}
              </div>
              {isOpen && meal && (
                <ul className="mt-2 space-y-1 border-t border-white/10 pt-2 text-sm">
                  {meal.foods.map(f => <li key={f.name} className="flex justify-between gap-2"><span>{f.name}</span><span className="text-mute">{f.kcal} kkal · {f.protein} g</span></li>)}
                </ul>
              )}
              {isOpen && it.id === 'whey' && <WheyDetail s={s} training={ses.training} />}
            </div>
          )
        })}
      </section>

      <QuickNotes day={day} date={date} log={log} />
    </div>
  )
}

function WheyDetail({ s, training }: { s: Settings; training: boolean }) {
  const g = wheyGrams(s.whey), sc = wheyScoops(s.whey)
  return (
    <div className="mt-2 space-y-1 border-t border-white/10 pt-2 text-sm">
      <p>{g} g bubuk{sc != null ? ` ≈ ${sc} scoop` : ' (isi volume scoop di Pengaturan)'} + {s.whey.waterMl} ml air dingin</p>
      <p className="text-mute">{training ? 'Minum 30-60 menit setelah latihan.' : 'Hari istirahat: minum sore (±16.30).'} {Math.round(170 * s.whey.servings)} kkal · {25 * s.whey.servings} g protein. Whey hanya melengkapi makanan; kurangi porsi bila perut tidak nyaman.</p>
    </div>
  )
}

function QuickNotes({ day, date, log }: { day: number; date: string; log?: DayLog }) {
  const [f, setF] = useState({ weightAm: '', sleepHours: '', proteinManual: '', notes: '' })
  useEffect(() => {
    setF({ weightAm: log?.weightAm?.toString() ?? '', sleepHours: log?.sleepHours?.toString() ?? '', proteinManual: log?.proteinManual?.toString() ?? '', notes: log?.notes ?? '' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, log?.day])
  const num = (v: string) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) ? n : null }
  const save = (k: keyof typeof f, v: string) => {
    setF(p => ({ ...p, [k]: v }))
    void patchDay(day, date, { [k]: k === 'notes' ? v : num(v) })
  }
  const rec = log?.recovery ?? 0
  return (
    <Card>
      <h2 className="h-display mb-3 text-xl">Catatan cepat</h2>
      <div className="grid grid-cols-3 gap-2">
        <label className="block"><span className="label">Berat pagi (kg)</span><input className="input mt-1" inputMode="decimal" value={f.weightAm} onChange={e => save('weightAm', e.target.value)} placeholder="56" /></label>
        <label className="block"><span className="label">Tidur (jam)</span><input className="input mt-1" inputMode="decimal" value={f.sleepHours} onChange={e => save('sleepHours', e.target.value)} placeholder="8" /></label>
        <label className="block"><span className="label">Protein (g)</span><input className="input mt-1" inputMode="decimal" value={f.proteinManual} onChange={e => save('proteinManual', e.target.value)} placeholder="auto" /></label>
      </div>
      <p className="label mt-3">Kondisi pemulihan</p>
      <div className="mt-1 flex gap-2" role="radiogroup" aria-label="Kondisi pemulihan 1 sampai 5">
        {[1, 2, 3, 4, 5].map(n => (
          <button key={n} role="radio" aria-checked={rec === n} onClick={() => void patchDay(day, date, { recovery: n })}
            className={`num h-12 flex-1 rounded-2xl text-xl transition ${rec >= n ? 'bg-red text-white' : 'bg-white/5 text-mute'}`}>{n}</button>
        ))}
      </div>
      <p className="mt-1 text-xs text-mute">1 = sangat pegal/lelah · 5 = segar</p>
      <label className="mt-3 block"><span className="label">Catatan</span>
        <textarea className="input mt-1 min-h-[88px] py-3" value={f.notes} onChange={e => save('notes', e.target.value)} placeholder="Nafsu makan, rasa otot, dll." /></label>
      <p className="mt-2 text-xs text-mute">Tersimpan otomatis.</p>
    </Card>
  )
}
