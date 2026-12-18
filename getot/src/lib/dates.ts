import { PROGRAM_DAYS } from '../data/program'

export const pad = (n: number) => String(n).padStart(2, '0')
export const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseISODate = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
export const diffDays = (a: Date, b: Date) =>
  Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 86400000)

/** Senin terdekat: hari ini bila Senin, bila tidak Senin berikutnya. */
export function nearestMonday(from = new Date()): string {
  const dow = from.getDay() // 0=Min
  const add = dow === 1 ? 0 : (8 - dow) % 7
  return toISODate(addDays(from, add))
}

/** Hari program (1..21) untuk tanggal tertentu; 0 bila belum mulai, 22+ bila sudah lewat. */
export const programDay = (startDate: string, today = new Date()) => diffDays(today, parseISODate(startDate)) + 1
export const clampDay = (n: number) => Math.min(PROGRAM_DAYS, Math.max(1, n))
export const dateForDay = (startDate: string, day: number) => toISODate(addDays(parseISODate(startDate), day - 1))

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
export const formatID = (iso: string) => { const d = parseISODate(iso); return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]}` }
export const shortID = (iso: string) => { const d = parseISODate(iso); return `${d.getDate()} ${BULAN[d.getMonth()]}` }

export const hmToMin = (hm: string) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m }
export const minToHm = (min: number) => { const m = ((min % 1440) + 1440) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}` }
export const dotTime = (hm: string) => hm.replace(':', '.')
