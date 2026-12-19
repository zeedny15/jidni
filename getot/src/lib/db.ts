import Dexie, { type Table } from 'dexie'
import type { DayLog, Measurement, Photo, SessionLog, SetLog, Settings } from './types'
import { nearestMonday } from './dates'
import { WHEY } from '../data/whey'

export class GetotDB extends Dexie {
  settings!: Table<Settings, string>
  days!: Table<DayLog, number>
  sets!: Table<SetLog, number>
  sessions!: Table<SessionLog, number>
  measurements!: Table<Measurement, number>
  photos!: Table<Photo, number>
  constructor(name = 'jidni-getot') {
    super(name)
    this.version(1).stores({
      settings: 'id',
      days: 'day, date',
      sets: '++id, day, exerciseId, [day+exerciseId]',
      sessions: 'day',
      measurements: 'day',
      photos: '++id, day, [day+pose]'
    })
  }
}

export const db = new GetotDB()

export const defaultSettings = (): Settings => ({
  id: 'main',
  startDate: nearestMonday(),
  wake: '06:30',
  trainStart: '17:00',
  trainEnd: '18:00',
  sleep: '22:30',
  glassMl: 250,
  whey: { servings: 1, waterMl: WHEY.defaultWaterMl, scoopGrams: null },
  wheyStockStart: WHEY.packGrams,
  programStarted: false,
  intensity: 'intens'
})

export async function getSettings(d: GetotDB = db): Promise<Settings> {
  const s = await d.settings.get('main')
  if (s) return { ...defaultSettings(), ...s }
  const def = defaultSettings()
  await d.settings.put(def)
  return def
}

export const patchSettings = (patch: Partial<Settings>, d: GetotDB = db) =>
  d.transaction('rw', d.settings, async () => {
    const cur = await getSettings(d)
    await d.settings.put({ ...cur, ...patch, id: 'main' })
  })

export const emptyDay = (day: number, date: string): DayLog => ({ day, date, checks: {}, water: 0, warmup: [] })

export async function patchDay(day: number, date: string, patch: Partial<DayLog> | ((d: DayLog) => Partial<DayLog>), d: GetotDB = db) {
  return d.transaction('rw', d.days, async () => {
    const cur = (await d.days.get(day)) ?? emptyDay(day, date)
    const p = typeof patch === 'function' ? patch(cur) : patch
    await d.days.put({ ...cur, ...p, day, date: cur.date || date })
  })
}

/** Minta penyimpanan persisten agar iOS/Safari tidak menghapus data otomatis. */
export async function requestPersist(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true
    if (navigator.storage?.persist) return await navigator.storage.persist()
  } catch { /* abaikan */ }
  return false
}
