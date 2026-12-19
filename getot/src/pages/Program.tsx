import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db'
import { useSettings, useToday } from '../lib/hooks'
import { dayProgress, statusOf } from '../lib/checklist'
import { dateForDay, shortID } from '../lib/dates'
import { EXERCISES, PROGRAM_DAYS, SESSIONS, rulesFor, planFor, getIntensity, WARMUP, COOLDOWN, sessionForDay, TARGETS, type SessionId } from '../data/program'
import { Card, PageHeader } from '../components/ui'

const SHORT: Record<SessionId, string> = { UA: 'UP A', LA: 'LOW A', UB: 'UP B', LB: 'LOW B', AR: 'AKTIF', FR: 'REST', CO: 'CORE' }

export default function Program() {
  const s = useSettings()
  const today = useToday(s)
  const nav = useNavigate()
  const logs = useLiveQuery(() => db.days.toArray(), []) ?? []
  const [tab, setTab] = useState<SessionId>('UA')
  const intens = (s?.intensity ?? getIntensity()) === 'intens'
  if (!s) return null
  return (
    <div className="space-y-4 land-cols">
      <PageHeader kicker="21 hari" title="Program" />
      <Card>
        <div className="mb-2 grid grid-cols-7 text-center text-[11px] text-mute">{['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(d => <span key={d}>{d}</span>)}</div>
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: PROGRAM_DAYS }, (_, i) => i + 1).map(d => {
            const log = logs.find(l => l.day === d)
            const pct = dayProgress(d, log, s).pct
            const past = d < today.raw
            const st = statusOf(pct)
            const label = st === 'selesai' ? 'selesai' : st === 'sebagian' ? 'sebagian' : past ? 'terlewat' : 'belum'
            const ses = sessionForDay(d)
            return (
              <button key={d} onClick={() => ses.training ? nav(`/latihan/${d}`) : nav('/hari-ini')} aria-label={`Hari ${d}, ${ses.name}, ${label}`}
                className={`flex aspect-[3/4] flex-col items-center justify-center rounded-2xl border text-center transition ${d === today.raw ? 'border-white' : 'border-white/10'} ${st === 'selesai' ? 'bg-red/90' : 'bg-white/[.04]'}`}>
                <span className="num text-lg leading-none">{d}</span>
                <span className="mt-0.5 text-[8.5px] font-semibold leading-tight">{SHORT[ses.id]}</span>
                <span className={`mt-1 h-1 w-4 rounded-full ${st === 'sebagian' ? 'bg-red' : past && st === 'kosong' ? 'bg-white/40' : 'bg-transparent'}`} />
                <span className="text-[8px] text-mute">{shortID(dateForDay(s.startDate, d))}</span>
              </button>
            )
          })}
        </div>
        <p className="mt-3 text-xs text-mute">Merah penuh = selesai · garis merah = sebagian · garis putih = terlewat. Ketuk hari latihan untuk membuka sesinya.</p>
      </Card>

      <Card>
        <div className="mb-3 flex gap-1 overflow-x-auto" role="tablist">
          {([...(['UA', 'LA', 'UB', 'LB'] as SessionId[]), ...(intens ? ['CO' as SessionId] : [])]).map(id => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`min-h-[44px] flex-1 whitespace-nowrap rounded-full px-3 text-sm font-semibold ${tab === id ? 'bg-white text-black' : 'bg-white/5 text-mute'}`}>{SESSIONS[id].name}</button>
          ))}
        </div>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-mute"><th className="py-1 font-medium">Gerakan</th><th className="font-medium">Set×Rep</th><th className="font-medium">Istr.</th><th className="font-medium">Beban</th></tr></thead>
          <tbody>
            {SESSIONS[tab].items.map((p, i) => {
              const ex = EXERCISES[p.exerciseId]
              return (
                <tr key={i} className="border-t border-white/10">
                  <td className="py-2 pr-2"><button className="text-left font-semibold underline decoration-white/20 underline-offset-4" onClick={() => nav(`/gerakan/${ex.id}`)}>{ex.name}</button>{ex.extra && <span className="chip-red ml-1 !px-2 !py-0 text-[10px]">perut+</span>}</td>
                  <td className="num">{p.sets}{intens && planFor(p, i, 3).bonus && <span className="text-mute">(+1)</span>}×{p.repMin === p.repMax ? p.repMin : `${p.repMin}-${p.repMax}`}{ex.timed ? 'd' : ''}{ex.perSide ? '/s' : ''}</td>
                  <td>{planFor(p, i, 3).restSec}d</td>
                  <td>{p.loadMin != null ? `${p.loadMin}-${p.loadMax}` : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-mute">Beban dalam kg per tangan. d = detik, /s = per sisi. perut+ = latihan perut tambahan (di luar PDF).</p>
      </Card>

      <Card>
        <h2 className="h-display mb-2 text-xl">Target sixpack</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Perut dilatih di <b>4 sesi per minggu</b>: plank (Upper A, Lower B), reverse crunch + side plank (Lower A), crunch (Upper B), dead bug (Lower B).</li>
          <li>Kualitas &gt; jumlah: gerakan pelan, perut "digulung", punggung bawah menempel lantai. Naikkan repetisi/detik bila semua set terasa mudah.</li>
          <li className="text-mute">Jujur saja: garis sixpack terlihat terutama dari <b className="text-white">lemak tubuh rendah</b>, bukan dari banyaknya crunch. Program ini surplus kalori untuk menambah otot, jadi perut dibangun dulu; garisnya makin jelas nanti saat lemak dijaga rendah. Hasil 21 hari = fondasi, bukan sixpack instan.</li>
        </ul>
      </Card>

      <Card>
        <h2 className="h-display mb-2 text-xl">Progresi 3 minggu <span className={intens ? 'chip-red align-middle' : 'chip align-middle'}>{intens ? 'MODE INTENS' : 'STANDAR (PDF)'}</span></h2>
        {intens && (
          <ul className="mb-3 list-disc space-y-1 pl-5 text-sm">
            <li>Set penuh sejak minggu 1 (tanpa pengurangan).</li>
            <li>Minggu 2: <b>+1 set</b> di 2 gerakan pertama; minggu 3: +1 set di 3 gerakan pertama.</li>
            <li>RIR lebih dekat ke gagal; set terakhir gerakan isolasi minggu 3 boleh sampai gagal (RIR 0). Compound tetap sisakan 1 repetisi.</li>
            <li>Istirahat gerakan isolasi dipotong 15 detik (minimal 45 detik).</li>
            <li>Rabu & Sabtu jadi <b>Core Day</b> (±15 menit sirkuit perut). Minggu tetap istirahat penuh.</li>
          </ul>
        )}
        <table className="w-full text-sm">
          <thead><tr className="text-left text-mute"><th className="py-1 font-medium">Minggu</th><th className="font-medium">Set</th><th className="font-medium">RIR</th><th className="font-medium">Tempo</th></tr></thead>
          <tbody>{rulesFor().map(r => (
            <tr key={r.week} className="border-t border-white/10"><td className="py-2"><b>{r.week}</b> · {r.phase}</td><td>{r.setDelta < 0 ? 'Target −1' : 'Target'}</td><td className="num">{r.rir}</td><td className="text-xs">{r.tempo}</td></tr>
          ))}</tbody>
        </table>
        <div className="mt-3 rounded-2xl bg-white/5 p-3 text-sm">
          <p className="font-semibold">Panduan RIR</p>
          <p className="text-mute">RIR = repetisi yang masih sanggup dilakukan sebelum gagal. RIR 3 = berhenti saat masih bisa 3 repetisi lagi. Naikkan beban 1-2 kg per tangan bila semua set mencapai batas atas repetisi dengan teknik baik.</p>
        </div>
      </Card>

      <Card>
        <h2 className="h-display mb-2 text-xl">Pemanasan & pendinginan</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">{WARMUP.map(w => <li key={w.label}>{w.label}</li>)}</ul>
        <p className="mt-2 text-sm text-mute">{COOLDOWN}</p>
      </Card>

      <Card>
        <h2 className="h-display mb-2 text-xl">Target harian</h2>
        <ul className="grid grid-cols-2 gap-2 text-sm">
          <li>Kalori <b>{TARGETS.kcalMin.toLocaleString('id-ID')}-{TARGETS.kcalMax.toLocaleString('id-ID')}</b></li>
          <li>Protein <b>{TARGETS.proteinMin}-{TARGETS.proteinMax} g</b></li>
          <li>Lemak <b>{TARGETS.fatMin}-{TARGETS.fatMax} g</b></li>
          <li>Karbo <b>{TARGETS.carbMin}-{TARGETS.carbMax} g</b></li>
          <li>Air <b>2,5-3 L</b></li>
          <li>Tidur <b>{TARGETS.sleepMin}-{TARGETS.sleepMax} jam</b></li>
        </ul>
      </Card>
    </div>
  )
}
