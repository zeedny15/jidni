import { describe, expect, it } from 'vitest'
import { suggest, volumeOf, formatLast } from '../src/lib/progression'
import { SESSIONS, setsForWeek } from '../src/data/program'
import type { SetLog } from '../src/lib/types'

const floor = SESSIONS.UA.items[0] // Floor Press 4x8-10, 4-7 kg
const mk = (reps: number[], weight = 4, rir = 2): SetLog[] => reps.map((r, i) => ({ day: 1, exerciseId: 'floor-press', setNo: i + 1, weight, reps: r, rir, ts: 0 }))

describe('suggest', () => {
  it('tanpa data: beban awal minimal', () => {
    expect(suggest(floor, [], 1)).toMatchObject({ kind: 'awal', load: 4 })
  })
  it('semua set mencapai batas atas → naik 1 kg (beban < 5)', () => {
    expect(suggest(floor, mk([10, 10, 10]), 2)).toMatchObject({ kind: 'naik', load: 5 })
  })
  it('beban ≥ 5 kg naik 2 kg', () => {
    expect(suggest(floor, mk([10, 10, 10, 10], 6), 2)).toMatchObject({ kind: 'naik', load: 8 })
  })
  it('belum semua set mencapai batas atas → tahan', () => {
    expect(suggest(floor, mk([10, 9, 8]), 2)).toMatchObject({ kind: 'tahan', load: 4 })
  })
  it('dua set gagal di bawah batas bawah → turun', () => {
    expect(suggest(floor, mk([8, 6, 5], 5), 2)).toMatchObject({ kind: 'turun', load: 4 })
  })
  it('RIR terlalu rendah di minggu 1 → tidak naik', () => {
    expect(suggest(floor, mk([10, 10, 10], 4, 0), 1).kind).toBe('tahan')
  })
})

describe('aturan minggu', () => {
  it('minggu 1 dikurangi 1 set', () => {
    expect(setsForWeek(floor, 1, 'standar')).toBe(3)
    expect(setsForWeek(floor, 2, 'standar')).toBe(4)
    expect(setsForWeek(floor, 3, 'standar')).toBe(4)
  })
})

describe('volume & format', () => {
  it('volume = beban × repetisi', () => { expect(volumeOf(mk([10, 10, 9]))).toBe(116) })
  it('format terakhir', () => { expect(formatLast(mk([10, 10, 9]))).toBe('4 kg × 10, 10, 9') })
})
