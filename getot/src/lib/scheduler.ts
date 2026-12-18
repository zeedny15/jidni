import { buildReminders } from './ics'
import { dateForDay, programDay } from './dates'
import { notify } from './device'
import type { Settings } from './types'

/**
 * Lapis 2 (tanpa server): menjadwalkan notifikasi untuk sisa hari ini selama aplikasi masih hidup
 * (terbuka atau baru saja diminimalkan). iOS menghentikan JavaScript saat aplikasi ditutup,
 * jadi untuk alarm andal tetap pakai kalender .ics (lapis 1).
 */
export function startInAppReminders(s: Settings): () => void {
  const timers: number[] = []
  const plan = () => {
    timers.splice(0).forEach(clearTimeout)
    const day = programDay(s.startDate)
    if (day < 1 || day > 21) return
    const date = dateForDay(s.startDate, day)
    const now = Date.now()
    for (const r of buildReminders(s).filter(r => r.day === day)) {
      const [y, m, d] = date.split('-').map(Number)
      const [h, mi] = r.time.split(':').map(Number)
      const at = new Date(y, m - 1, d, h, mi - r.alarmMinBefore).getTime()
      const delta = at - now
      if (delta > 0 && delta < 86400000) timers.push(window.setTimeout(() => void notify(r.title, r.desc, `${r.day}-${r.key}`), delta))
    }
  }
  plan()
  const onVis = () => { if (document.visibilityState === 'visible') plan() }
  document.addEventListener('visibilitychange', onVis)
  return () => { timers.forEach(clearTimeout); document.removeEventListener('visibilitychange', onVis) }
}
