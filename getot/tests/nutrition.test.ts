import { describe, expect, it } from 'vitest'
import { setIntensity } from '../src/data/program'
setIntensity('standar') // angka di file ini mengikuti program asli
import { nutritionTotals, checklistFor, streak, statusOf } from '../src/lib/checklist'
import { defaultSettings } from '../src/lib/db'
import { MEALS } from '../src/data/menu'

const all = { breakfast: true, snack: true, lunch: true, preworkout: true, whey: true, dinner: true }
const whey1 = { servings: 1 as const, waterMl: 250, scoopGrams: null }

describe('nutritionTotals', () => {
  it('hari latihan dengan semua item ≈ 2.585 kkal & 132 g protein', () => {
    const t = nutritionTotals(1, all, whey1) // hari 1 = Upper A
    expect(t.kcal).toBe(2585)
    expect(t.protein).toBe(132)
  })
  it('kosong bila tidak ada yang dicentang', () => {
    expect(nutritionTotals(1, {}, whey1)).toEqual({ kcal: 0, protein: 0 })
  })
  it('hari istirahat: pra-latihan & pisang pasca-latihan tidak dihitung, whey tetap', () => {
    const t = nutritionTotals(3, all, whey1) // hari 3 = istirahat aktif
    expect(t.kcal).toBe(2585 - 200 - 100)
    expect(t.protein).toBe(132 - 2 - 1)
  })
  it('setengah saji whey', () => {
    const t = nutritionTotals(1, { whey: true }, { ...whey1, servings: 0.5 })
    expect(t.kcal).toBe(85 + MEALS.postworkout.foods[0].kcal)
    expect(t.protein).toBe(12.5 + 1)
  })
})

describe('checklist', () => {
  it('hari latihan punya item latihan, hari istirahat punya pemulihan', () => {
    const s = defaultSettings()
    expect(checklistFor(1, s).map(i => i.id)).toContain('workout')
    expect(checklistFor(3, s).map(i => i.id)).not.toContain('workout')
    expect(checklistFor(7, s).map(i => i.id)).toContain('recovery')
    expect(checklistFor(1, s)).toHaveLength(10)
  })
  it('streak & status', () => {
    expect(streak(5, { 1: 1, 2: 1, 3: 0.5, 4: 0.9, 5: 0.2 })).toBe(1)
    expect(streak(4, { 1: 1, 2: 1, 3: 1, 4: 1 })).toBe(4)
    expect(statusOf(0.8)).toBe('selesai'); expect(statusOf(0.1)).toBe('sebagian'); expect(statusOf(0)).toBe('kosong')
  })
})
