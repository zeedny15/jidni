import { describe, expect, it } from 'vitest'
import { SESSIONS, planFor, sessionForDay, ruleForDay } from '../src/data/program'

const ua = SESSIONS.UA.items

describe('mode intens', () => {
  it('minggu 1 tanpa pengurangan set', () => {
    expect(planFor(ua[0], 0, 1, 'intens').sets).toBe(4)
    expect(planFor(ua[0], 0, 1, 'standar').sets).toBe(3)
  })
  it('bonus set compound minggu 2 dan 3', () => {
    expect(planFor(ua[0], 0, 2, 'intens')).toMatchObject({ sets: 5, bonus: true })
    expect(planFor(ua[2], 2, 2, 'intens').bonus).toBe(false)
    expect(planFor(ua[2], 2, 3, 'intens')).toMatchObject({ sets: 4, bonus: true })
    expect(planFor(ua[6], 6, 3, 'intens').bonus).toBe(false) // plank (berbasis detik)
  })
  it('istirahat isolasi dipotong, minimal 45 detik', () => {
    expect(planFor(ua[0], 0, 2, 'intens').restSec).toBe(90)
    expect(planFor(ua[3], 3, 2, 'intens').restSec).toBe(45)
    expect(planFor(ua[2], 2, 2, 'intens').restSec).toBe(60)
    expect(planFor(ua[3], 3, 2, 'standar').restSec).toBe(60)
  })
  it('Rabu & Sabtu jadi Core Day, Minggu tetap istirahat', () => {
    expect(sessionForDay(3, 'intens').id).toBe('CO')
    expect(sessionForDay(6, 'intens').id).toBe('CO')
    expect(sessionForDay(7, 'intens').id).toBe('FR')
    expect(sessionForDay(3, 'standar').id).toBe('AR')
  })
  it('RIR', () => {
    expect(ruleForDay(1, 'intens').rir).toBe('2-3')
    expect(ruleForDay(1, 'standar').rir).toBe('3-4')
  })
})
