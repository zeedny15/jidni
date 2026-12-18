import type { GetotDB } from './db'
import type { DayLog, Measurement, SessionLog, SetLog, Settings } from './types'

export const BACKUP_FORMAT = 'jidni-getot-backup'
export const BACKUP_VERSION = 1

export interface BackupPhoto { day: number; pose: string; ts: number; dataUrl: string }
export interface Backup {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: string
  settings: Settings | null
  days: DayLog[]
  sets: SetLog[]
  sessions: SessionLog[]
  measurements: Measurement[]
  photos: BackupPhoto[]
}

async function blobToDataUrl(b: Blob): Promise<string> {
  const bytes = new Uint8Array(await b.arrayBuffer())
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return `data:${b.type || 'application/octet-stream'};base64,${btoa(bin)}`
}
export function dataUrlToBlob(url: string): Blob {
  const [head, data] = url.split(',')
  const mime = /data:(.*?);base64/.exec(head)?.[1] ?? 'application/octet-stream'
  const bin = atob(data); const arr = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i)
  return new Blob([arr], { type: mime })
}

export async function exportData(d: GetotDB): Promise<Backup> {
  const photos = await d.photos.toArray()
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    settings: (await d.settings.get('main')) ?? null,
    days: await d.days.toArray(),
    sets: await d.sets.toArray(),
    sessions: await d.sessions.toArray(),
    measurements: await d.measurements.toArray(),
    photos: await Promise.all(photos.map(async p => ({ day: p.day, pose: p.pose, ts: p.ts, dataUrl: await blobToDataUrl(p.blob) })))
  }
}

const isNum = (x: unknown) => typeof x === 'number' && Number.isFinite(x)
const isArr = Array.isArray

/** Validasi isi cadangan. Mengembalikan daftar masalah (kosong = valid). */
export function validateBackup(x: unknown): string[] {
  const e: string[] = []
  if (!x || typeof x !== 'object') return ['Berkas bukan objek JSON.']
  const b = x as Record<string, unknown>
  if (b.format !== BACKUP_FORMAT) e.push('Format bukan cadangan Jidni Getot.')
  if (!isNum(b.version) || (b.version as number) > BACKUP_VERSION) e.push('Versi cadangan tidak didukung.')
  for (const k of ['days', 'sets', 'sessions', 'measurements', 'photos']) if (!isArr(b[k])) e.push(`Bagian "${k}" hilang atau bukan daftar.`)
  if (e.length) return e
  ;(b.days as DayLog[]).forEach((d, i) => { if (!isNum(d.day) || d.day < 1 || d.day > 21 || typeof d.checks !== 'object') e.push(`Hari #${i + 1} tidak valid.`) })
  ;(b.sets as SetLog[]).forEach((s, i) => { if (!isNum(s.day) || typeof s.exerciseId !== 'string' || !isNum(s.weight) || !isNum(s.reps)) e.push(`Set #${i + 1} tidak valid.`) })
  ;(b.photos as BackupPhoto[]).forEach((p, i) => { if (typeof p.dataUrl !== 'string' || !p.dataUrl.startsWith('data:')) e.push(`Foto #${i + 1} tidak valid.`) })
  if (b.settings != null && (typeof b.settings !== 'object' || typeof (b.settings as Settings).startDate !== 'string')) e.push('Pengaturan tidak valid.')
  return e.slice(0, 10)
}

/** Menimpa seluruh data dengan isi cadangan (setelah validasi). */
export async function importData(d: GetotDB, x: unknown) {
  const errors = validateBackup(x)
  if (errors.length) throw new Error(errors.join('\n'))
  const b = x as Backup
  await d.transaction('rw', [d.settings, d.days, d.sets, d.sessions, d.measurements, d.photos], async () => {
    await Promise.all([d.settings.clear(), d.days.clear(), d.sets.clear(), d.sessions.clear(), d.measurements.clear(), d.photos.clear()])
    if (b.settings) await d.settings.put({ ...b.settings, id: 'main' })
    await d.days.bulkPut(b.days)
    await d.sets.bulkAdd(b.sets.map(({ id: _id, ...s }) => s))
    await d.sessions.bulkPut(b.sessions)
    await d.measurements.bulkPut(b.measurements)
    await d.photos.bulkAdd(b.photos.map(p => ({ day: p.day, pose: p.pose as 'depan', ts: p.ts, blob: dataUrlToBlob(p.dataUrl) })))
  })
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a'); a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
