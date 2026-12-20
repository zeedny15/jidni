import { MEALS, type MealId } from '../data/menu'
import { sessionForDay } from '../data/program'
import { wheyMacros, type WheySettings } from '../data/whey'
import type { CheckId, DayLog, Settings, FoodEntry } from './types'
import { dotTime, hmToMin, minToHm } from './dates'

export interface CheckItem { id: CheckId; label: string; time?: string; sub?: string; meal?: MealId }

export function checklistFor(day: number, s: Pick<Settings, 'wake' | 'trainStart' | 'trainEnd' | 'sleep' | 'whey'>): CheckItem[] {
  const training = sessionForDay(day).training
  const wheyTime = training ? minToHm(hmToMin(s.trainEnd) + 30) : '16:30'
  const items: CheckItem[] = [
    { id: 'wake', label: 'Bangun dan minum air', time: dotTime(s.wake), sub: '1-2 gelas air putih' },
    { id: 'breakfast', label: 'Sarapan', time: MEALS.breakfast.time, meal: 'breakfast' },
    { id: 'snack', label: 'Snack pagi', time: MEALS.snack.time, meal: 'snack' },
    { id: 'lunch', label: 'Makan siang', time: MEALS.lunch.time, meal: 'lunch' }
  ]
  if (training) {
    items.push({ id: 'preworkout', label: 'Makan sebelum latihan', time: dotTime(minToHm(hmToMin(s.trainStart) - 60)), meal: 'preworkout' })
    items.push({ id: 'workout', label: `Latihan ${sessionForDay(day).name}`, time: dotTime(s.trainStart) })
  }
  items.push({
    id: 'whey', label: training ? 'Whey sesudah latihan' : 'Whey sore (pengganti camilan sore)', time: dotTime(wheyTime),
    sub: `${s.whey.servings === 1 ? '1 saji' : '½ saji'} dalam ${s.whey.waterMl} ml air dingin${training ? ' + pisang 1' : ''}`
  })
  items.push({ id: 'dinner', label: 'Makan malam', time: MEALS.dinner.time, meal: 'dinner' })
  items.push({ id: 'water', label: 'Air minum', sub: 'Target 2,5-3 liter' })
  if (!training) items.push({ id: 'recovery', label: 'Pemulihan: peregangan / jalan 20-30 menit' })
  items.push({ id: 'sleep', label: 'Tidur sesuai target', time: dotTime(s.sleep), sub: '7-9 jam' })
  return items
}

export const waterTargetGlasses = (glassMl: number) => Math.ceil(2500 / glassMl)

export function isChecked(item: CheckItem, log: DayLog | undefined, glassMl: number) {
  if (!log) return false
  if (item.id === 'water') return log.water >= waterTargetGlasses(glassMl)
  return !!log.checks[item.id]
}

export function dayProgress(day: number, log: DayLog | undefined, s: Settings) {
  const items = checklistFor(day, s)
  const done = items.filter(i => isChecked(i, log, s.glassMl)).length
  return { done, total: items.length, pct: items.length ? done / items.length : 0 }
}

export type DayStatus = 'selesai' | 'sebagian' | 'kosong'
export const statusOf = (pct: number): DayStatus => (pct >= 0.8 ? 'selesai' : pct > 0 ? 'sebagian' : 'kosong')

/**
 * Total kalori & protein hari itu.
 * - Item menu yang dicentang dihitung dari menu program.
 * - Bila untuk satu waktu makan ada laporan makanan (Tanya Gizi), laporan itu yang dihitung, bukan menunya.
 * - Whey dari laporan menggantikan whey dari checklist (tidak dihitung dua kali).
 */
export function nutritionTotals(day: number, checks: DayLog['checks'], whey: WheySettings, foods: FoodEntry[] = []) {
  const training = sessionForDay(day).training
  const logged = new Set(foods.map(f => f.slot).filter(Boolean))
  const wheyLogged = foods.some(f => f.foodId === 'whey')
  let kcal = 0, protein = 0
  const add = (id: MealId) => { if (logged.has(id)) return; MEALS[id].foods.forEach(f => { kcal += f.kcal; protein += f.protein }) }
  if (checks.breakfast) add('breakfast')
  if (checks.snack) add('snack')
  if (checks.lunch) add('lunch')
  if (training && checks.preworkout) add('preworkout')
  if (checks.whey) {
    if (!wheyLogged) { const w = wheyMacros(whey); kcal += w.kcal; protein += w.protein }
    if (training) add('postworkout')
  }
  if (checks.dinner) add('dinner')
  for (const f of foods) { kcal += f.kcal; protein += f.protein }
  return { kcal: Math.round(kcal), protein: Math.round(protein * 10) / 10 }
}

/** Streak: hari berturut-turut berstatus selesai, dihitung mundur dari hari ini (hari ini boleh belum selesai). */
export function streak(today: number, pctByDay: Record<number, number>) {
  let n = 0
  let d = today
  if ((pctByDay[d] ?? 0) < 0.8) d--
  for (; d >= 1; d--) { if ((pctByDay[d] ?? 0) >= 0.8) n++; else break }
  return n
}
