import { rulesFor, type Intensity, type Prescription } from '../data/program'
import type { SetLog } from './types'

export interface Suggestion { kind: 'naik' | 'tahan' | 'turun' | 'awal'; text: string; load?: number }

const round05 = (n: number) => Math.round(n * 2) / 2

/**
 * Saran progresi dari sesi sebelumnya untuk gerakan yang sama.
 * - Semua set mencapai batas atas repetisi (dan RIR tidak di bawah target minggu) -> naik 1-2 kg/tangan.
 * - Ada set di bawah batas bawah repetisi -> tahan (atau turunkan bila >1 set gagal).
 */
export function suggest(p: Prescription, last: SetLog[], week: 1 | 2 | 3, timed = false, intensity?: Intensity): Suggestion {
  const rule = rulesFor(intensity)[week - 1]
  if (!last.length) {
    if (timed) return { kind: 'awal', text: `Mulai ${p.repMin} detik, fokus badan lurus.` }
    if (p.loadMin == null) return { kind: 'awal', text: 'Tanpa beban / beban ringan, fokus teknik.' }
    return { kind: 'awal', text: `Mulai ${p.loadMin} kg per tangan (rentang ${p.loadMin}-${p.loadMax} kg).`, load: p.loadMin }
  }
  const weight = Math.max(...last.map(s => s.weight))
  const allTop = last.every(s => s.reps >= p.repMax)
  const minRir = Math.min(...last.map(s => s.rir))
  const fails = last.filter(s => s.reps < p.repMin).length
  if (timed) {
    return allTop
      ? { kind: 'naik', text: `Semua set ${p.repMax} detik tercapai. Coba +10 detik bila teknik tetap rapi.` }
      : { kind: 'tahan', text: `Ulangi target ${p.repMin} detik.` }
  }
  if (allTop && minRir >= Math.max(1, rule.rirMin - 1)) {
    const step = weight < 5 ? 1 : 2
    return { kind: 'naik', text: `Semua set mencapai ${p.repMax} repetisi. Naik ${step} kg → ${round05(weight + step)} kg per tangan (bila teknik baik).`, load: round05(weight + step) }
  }
  if (fails >= 2 && weight > 1) {
    const load = round05(Math.max(1, weight - 1))
    return { kind: 'turun', text: `${fails} set di bawah ${p.repMin} repetisi. Turunkan ke ${load} kg dan rapikan teknik.`, load }
  }
  return { kind: 'tahan', text: `Tahan ${weight} kg. Kejar ${p.repMax} repetisi di semua set dulu.`, load: weight }
}

/** Volume = beban (kg per tangan) × repetisi, dijumlah semua set. */
export const volumeOf = (sets: Pick<SetLog, 'weight' | 'reps'>[]) =>
  Math.round(sets.reduce((a, s) => a + s.weight * s.reps, 0) * 10) / 10

export const formatLast = (sets: SetLog[], timed = false) => {
  if (!sets.length) return ''
  const w = Math.max(...sets.map(s => s.weight))
  const reps = [...sets].sort((a, b) => a.setNo - b.setNo).map(s => s.reps).join(', ')
  return timed ? `${reps} detik` : `${w} kg × ${reps}`
}
