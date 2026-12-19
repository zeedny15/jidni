import { describe, expect, it } from 'vitest'
import { setIntensity } from '../src/data/program'
setIntensity('standar') // angka di file ini mengikuti program asli
import { buildICS, buildReminders } from '../src/lib/ics'
import { defaultSettings } from '../src/lib/db'
import { nearestMonday } from '../src/lib/dates'

describe('ics', () => {
  const s = { ...defaultSettings(), startDate: '2026-12-21' }
  it('21 hari dengan VALARM, reminder tidur 45 menit sebelum jam tidur', () => {
    const r = buildReminders(s)
    expect(new Set(r.map(x => x.day)).size).toBe(21)
    expect(r.find(x => x.day === 1 && x.key === 'sleep')?.time).toBe('21:45')
    expect(r.find(x => x.day === 1 && x.key === 'preworkout')?.time).toBe('16:30')
    expect(r.find(x => x.day === 1 && x.key === 'workout')?.alarmMinBefore).toBe(15)
    expect(r.find(x => x.day === 3 && x.key === 'whey')?.time).toBe('16:30')
    const ics = buildICS(s, { tzid: 'Asia/Jakarta', now: new Date('2026-12-18T00:00:00Z') })
    expect(ics).toContain('BEGIN:VALARM')
    expect(ics.match(/BEGIN:VEVENT/g)?.length).toBe(r.length)
    expect(ics).toContain('DTSTART;TZID=Asia/Jakarta:20261221T063000')
    expect(ics.split('\r\n').every(l => l.length <= 75)).toBe(true)
  })
  it('mode intens: Core Day hari 3 punya latihan', () => {
    setIntensity('intens')
    const r = buildReminders(s)
    expect(r.find(x => x.day === 3 && x.key === 'workout')?.title).toBe('Latihan Core Day')
    setIntensity('standar')
  })
  it('berkas pembatalan', () => {
    const ics = buildICS(s, { cancel: true })
    expect(ics).toContain('METHOD:CANCEL'); expect(ics).not.toContain('VALARM')
  })
  it('Senin terdekat', () => {
    expect(nearestMonday(new Date(2026, 11, 18))).toBe('2026-12-21') // Jumat → Senin
    expect(nearestMonday(new Date(2026, 11, 21))).toBe('2026-12-21') // Senin → hari itu
  })
})
