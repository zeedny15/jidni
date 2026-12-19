import { useState } from 'react'
import { startToday } from '../lib/start'
import { formatID, programDay, toISODate } from '../lib/dates'
import type { Settings } from '../lib/types'
import { Card } from './ui'

/** Tombol untuk menjadikan hari ini Hari 1 (bila program sudah dijalankan lebih awal dari tanggal di pengaturan). */
export function StartTodayCard({ s, compact }: { s: Settings; compact?: boolean }) {
  const [mark, setMark] = useState(true)
  const [done, setDone] = useState<string | null>(null)
  const isToday = s.startDate === toISODate(new Date())
  if (isToday && !done) return null
  const raw = programDay(s.startDate)
  if (raw > 1 && compact) return null
  const run = async () => {
    const msg = mark
      ? 'Jadikan hari ini Hari 1 dan centang semua checklist hari ini?'
      : 'Jadikan hari ini Hari 1?'
    if (!confirm(msg)) return
    await startToday(mark)
    setDone(mark ? 'Hari ini = Hari 1, semua checklist tercentang. Besok Hari 2.' : 'Hari ini = Hari 1.')
  }
  return (
    <Card strong>
      <p className="label">Tanggal mulai</p>
      {done ? (
        <p className="mt-1 text-sm" role="status">✅ {done} Buka <b>Atur Reminder</b> lalu unduh ulang kalender (hapus kalender lama dulu).</p>
      ) : (
        <>
          <p className="mt-1 font-semibold">Sudah mulai hari ini?</p>
          <p className="text-sm text-mute">Saat ini Hari 1 = {formatID(s.startDate)}. Jadikan hari ini Hari 1, jadi besok sudah Hari 2.</p>
          <label className="mt-3 flex min-h-[48px] items-center gap-3 text-sm">
            <input type="checkbox" className="h-5 w-5 accent-[#E10600]" checked={mark} onChange={e => setMark(e.target.checked)} />
            Semua checklist hari ini sudah aku lakukan
          </label>
          <button className="btn-red mt-2 w-full" onClick={run}>Mulai hari ini (Hari 1)</button>
        </>
      )}
    </Card>
  )
}
