// @vitest-environment node
import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { GetotDB, defaultSettings } from '../src/lib/db'
import { exportData, importData, validateBackup } from '../src/lib/backup'

describe('export / import', () => {
  it('ekspor lalu impor mengembalikan data yang sama', async () => {
    const a = new GetotDB('test-a')
    await a.settings.put({ ...defaultSettings(), startDate: '2026-12-21' })
    await a.days.put({ day: 1, date: '2026-12-21', checks: { breakfast: true }, water: 4, warmup: [true], weightAm: 56.2 })
    await a.sets.add({ day: 1, exerciseId: 'floor-press', setNo: 1, weight: 4, reps: 10, rir: 3, ts: 1 })
    await a.measurements.put({ day: 1, weight: 56 })
    await a.photos.add({ day: 1, pose: 'depan', blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }), ts: 1 })
    const dump = JSON.parse(JSON.stringify(await exportData(a)))
    expect(validateBackup(dump)).toEqual([])

    const b = new GetotDB('test-b')
    await b.days.put({ day: 5, date: 'x', checks: {}, water: 0, warmup: [] })
    await importData(b, dump)
    expect(await b.days.count()).toBe(1)
    expect((await b.days.get(1))?.weightAm).toBe(56.2)
    expect((await b.settings.get('main'))?.startDate).toBe('2026-12-21')
    expect(await b.sets.count()).toBe(1)
    const ph = await b.photos.toArray()
    expect(ph).toHaveLength(1)
    expect(ph[0].pose).toBe('depan')
  })

  it('menolak berkas yang salah tanpa menimpa data', async () => {
    const c = new GetotDB('test-c')
    await c.days.put({ day: 2, date: 'x', checks: {}, water: 1, warmup: [] })
    expect(validateBackup({ hello: 1 }).length).toBeGreaterThan(0)
    expect(validateBackup({ format: 'jidni-getot-backup', version: 1, days: [{ day: 99, checks: {} }], sets: [], sessions: [], measurements: [], photos: [] })).toContain('Hari #1 tidak valid.')
    await expect(importData(c, { nope: true })).rejects.toThrow()
    expect(await c.days.count()).toBe(1)
  })
})
