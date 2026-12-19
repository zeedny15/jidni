import { db, getSettings, patchDay, patchSettings } from './db'
import { checklistFor, waterTargetGlasses } from './checklist'
import { dateForDay, toISODate } from './dates'
import { WARMUP } from '../data/program'
import type { GetotDB } from './db'

/**
 * Jadikan hari ini Hari 1. Bila markToday, seluruh checklist Hari 1 (termasuk air & pemanasan)
 * ditandai selesai, karena pengguna sudah menjalankannya. Data hari lain tidak dihapus.
 */
export async function startToday(markToday: boolean, today = new Date(), d: GetotDB = db) {
  const startDate = toISODate(today)
  await patchSettings({ startDate }, d)
  // samakan tanggal yang tersimpan di catatan harian dengan tanggal mulai baru
  await d.days.toCollection().modify(x => { x.date = dateForDay(startDate, x.day) })
  if (markToday) {
    const s = await getSettings(d)
    const checks = Object.fromEntries(checklistFor(1, s).filter(i => i.id !== 'water').map(i => [i.id, true]))
    await patchDay(1, startDate, cur => ({
      checks: { ...cur.checks, ...checks },
      water: Math.max(cur.water, waterTargetGlasses(s.glassMl)),
      warmup: WARMUP.map(() => true)
    }), d)
  }
  return startDate
}
