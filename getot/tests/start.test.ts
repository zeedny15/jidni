// @vitest-environment node
import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { GetotDB, defaultSettings, getSettings } from '../src/lib/db'
import { startToday } from '../src/lib/start'
import { buildICS } from '../src/lib/ics'
import { dayProgress } from '../src/lib/checklist'

describe('mulai hari ini', () => {
  it('hari ini jadi Hari 1, checklist Hari 1 tercentang, tanggal catatan ikut berubah', async () => {
    const d = new GetotDB('test-start')
    await d.settings.put({ ...defaultSettings(), startDate: '2026-12-21' })
    await d.days.put({ day: 1, date: '2026-12-21', checks: { breakfast: true }, water: 1, warmup: [true] })
    await startToday(true, new Date(2026, 11, 19, 20, 0), d)
    const s = await getSettings(d)
    expect(s.startDate).toBe('2026-12-19')
    const day1 = await d.days.get(1)
    expect(day1?.date).toBe('2026-12-19')
    expect(dayProgress(1, day1, s).pct).toBe(1)
    expect(day1?.warmup.every(Boolean)).toBe(true)
  })
  it('kalender dari Hari 2 tidak memuat event Hari 1 atau yang sudah lewat', () => {
    const s = { ...defaultSettings(), startDate: '2026-12-19' }
    const ics = buildICS(s, { fromDay: 2, now: new Date(2026, 11, 19, 20, 0) })
    expect(ics).not.toMatch(/· H1\b/)
    expect(ics).toMatch(/· H2\b/)
    expect(ics).toContain('DTSTART;TZID=')
    expect(ics).not.toMatch(/DTSTART;TZID=[^:]+:20261219T/)
  })
})
