import { describe, expect, it } from 'vitest'
import { answer, findFoods, normalize, slotOf, type AskCtx } from '../src/lib/assistant'
import { nutritionTotals } from '../src/lib/checklist'
import type { DayLog } from '../src/lib/types'

const settings = { trainStart: '17:00', trainEnd: '18:00', whey: { servings: 1 as const, waterMl: 250, scoopGrams: null }, glassMl: 250 }
const at = (h: number, m = 0) => new Date(2026, 11, 20, h, m)
// hari 2 = Lower A (hari latihan)
const ctx = (h: number, log?: DayLog): AskCtx => ({ day: 2, log, settings, now: at(h), rand: () => 0 })
const empty = (): DayLog => ({ day: 2, date: '2026-12-20', checks: {}, water: 0, warmup: [] })

describe('normalize & findFoods', () => {
  it('mengubah angka kata dan awalan se-', () => {
    expect(normalize('Sepiring nasi dan dua telur')).toBe('1 piring nasi dan 2 telur')
    expect(normalize('lima belas suap ayam')).toBe('15 suap ayam')
    expect(normalize('satu setengah porsi')).toBe('1.5 porsi')
  })
  it('mengenali makanan, jumlah, dan satuan suap', () => {
    const hits = findFoods(normalize('nasi, ayam 15 suap, dan 2 telur'))
    expect(hits.map(h => h.food.id)).toEqual(['nasi', 'ayam', 'telur'])
    expect(hits[1].grams).toBe(105)
    expect(Math.round(hits[1].protein)).toBe(26)
    expect(hits[2].qty).toBe(2)
  })
  it('alias dari pengenal suara untuk L-Men', () => {
    expect(findFoods(normalize('minum elemen'))[0].food.id).toBe('lmen')
    expect(findFoods(normalize('minum Elman'))[0].food.id).toBe('lmen')
  })
  it('frasa lebih panjang menang (mie ayam bukan mie + ayam)', () => {
    expect(findFoods(normalize('mie ayam')).map(h => h.food.id)).toEqual(['mie-ayam'])
  })
})

describe('slotOf', () => {
  it('kata waktu dan jam', () => {
    expect(slotOf('pagi makan nasi', ctx(14))).toBe('breakfast')
    expect(slotOf('habis latihan minum whey', ctx(9))).toBe('postworkout')
    expect(slotOf('makan nasi', ctx(13))).toBe('lunch')
    expect(slotOf('makan nasi', ctx(20))).toBe('dinner')
  })
})

describe('answer', () => {
  it('pertanyaan selalu dibuka dengan jawaban langsung', () => {
    for (const q of ['boleh makan nasi goreng?', 'boleh minum es teh?', 'pengen martabak manis boleh gak']) {
      expect(answer(q, ctx(13, empty())).text).toMatch(/^(Boleh|Jangan dulu|Mending jangan dulu)/)
    }
  })
  it('malam hari kurang protein: risiko kekurangan disebut', () => {
    const r = answer('sisa protein berapa', ctx(21, { ...empty(), checks: { breakfast: true } }))
    expect(r.text).toMatch(/pemulihan otot jadi lambat/)
  })
  it('laporan sarapan dicatat, dicentang, dan menggantikan menu sarapan', () => {
    const r = answer('Pagi aku udah makan nasi, ayam 15 suap, dan 2 telur', ctx(14, empty()))
    expect(r.log?.map(f => f.foodId)).toEqual(['nasi', 'ayam', 'telur'])
    expect(r.log?.every(f => f.slot === 'breakfast')).toBe(true)
    expect(r.checks).toContain('breakfast')
    const t = nutritionTotals(2, { breakfast: true }, settings.whey, r.log)
    expect(Math.round(t.protein)).toBe(43) // 4 + 26 + 13, bukan menu sarapan 32,5 g
  })
  it('pertanyaan tidak mencatat apa pun', () => {
    const r = answer('siang boleh makan mie instan plus telur?', ctx(11, empty()))
    expect(r.log).toBeUndefined()
    expect(r.text).toMatch(/^Boleh/)
    expect(r.text).toMatch(/Natriumnya tinggi/)
    expect(r.chart?.addP).toBeCloseTo(14.5)
  })
  it('laporan lalu pertanyaan dalam satu kalimat', () => {
    const r = answer('tadi pagi makan nasi ayam telur, terus siang boleh makan bakso?', ctx(11, empty()))
    expect(r.log?.map(f => f.foodId)).toEqual(['nasi', 'ayam', 'telur'])
    expect(r.text).toMatch(/udah aku catat/)
    expect(r.text).toMatch(/Sarapan:/)
    expect(r.text).toMatch(/Boleh/)
  })
  it('peringatan bila protein lewat target', () => {
    const log = { ...empty(), checks: { breakfast: true, snack: true, lunch: true, preworkout: true, dinner: true } }
    const r = answer('habis latihan boleh minum whey sama elemen dan 3 telur?', ctx(18, log))
    expect(r.text).toMatch(/^(Jangan dulu|Mending jangan dulu)/)
    expect(r.text).toMatch(/Risiko kelebihan protein/)
    expect(r.speech).not.toMatch(/[✋⚠️]/u)
  })
  it('air putih menambah gelas', () => {
    const r = answer('aku udah minum air putih 2 gelas', ctx(10, empty()))
    expect(r.waterAdd).toBe(2)
    expect(r.log).toBeUndefined()
  })
  it('makanan di luar daftar dari angka label', () => {
    const r = answer('catat 250 kkal 12 gram protein', ctx(15, empty()))
    expect(r.log?.[0].kcal).toBe(250)
    expect(r.log?.[0].protein).toBe(12)
  })
  it('hapus yang terakhir', () => {
    const first = answer('pagi udah makan nasi', ctx(9, empty()))
    const log = { ...empty(), foods: first.log }
    const r = answer('hapus yang terakhir', ctx(9, log))
    expect(r.undoGroup).toBe(first.log![0].group)
  })
  it('sisa target dan saran', () => {
    const st = answer('sisa protein berapa?', ctx(15, empty()))
    expect(st.text).toMatch(/^Protein kamu hari ini 0 g\. Kurang 110 g lagi/)
    expect(st.chart).toEqual({ p: 0, k: 0 })
    expect(answer('saran makan malam dong', ctx(18, empty())).text).toMatch(/makan malam/)
  })
})

describe('pengetahuan umum & perbandingan', () => {
  it('risiko kelebihan kalori dijawab sebagai topik, dengan grafik', () => {
    const r = answer('kalau kelebihan kalori target itu kenapa?', ctx(13))
    expect(r.kind).toBe('topic')
    expect(r.text).toMatch(/lemak/)
    expect(r.chart).toBeDefined()
  })
  it('risiko kelebihan protein tidak dianggap laporan makan', () => {
    const r = answer('resiko kelebihan protein apa aja?', ctx(13))
    expect(r.kind).toBe('topic')
    expect(r.log).toBeUndefined()
    expect(r.text).toMatch(/Ginjal/)
  })
  it('sisa protein tetap rekap, bukan topik', () => {
    expect(answer('sisa protein berapa?', ctx(13)).kind).toBe('status')
  })
  it('mending A atau B memilih satu dan menjelaskan', () => {
    const r = answer('mending makan tempe goreng atau dada ayam?', ctx(13))
    expect(r.kind).toBe('compare')
    expect(r.text).toMatch(/^(Mending|Pilih) Ayam/i)
    expect(r.log).toBeUndefined()
    expect(r.chart?.addP).toBeGreaterThan(20)
  })
  it('pertanyaan umum lain: tidur, pegal, kreatin', () => {
    expect(answer('kalau kurang tidur ngaruh gak ke otot?', ctx(13)).text).toMatch(/Tidur/)
    expect(answer('badan pegal boleh latihan?', ctx(13)).text).toMatch(/^Pegal/)
    expect(answer('kreatin aman gak?', ctx(13)).text).toMatch(/^Boleh/)
  })
  it('yang benar-benar tidak dikenal ditandai unknown', () => {
    expect(answer('siapa presiden pertama indonesia', ctx(13)).kind).toBe('unknown')
  })
})

describe('risiko dengan angka sendiri', () => {
  it('"proteinnya 175 itu kan lebih, resikonya apa" → topik + angka hari ini', () => {
    const r = answer('kan udah makan total 140 ya proteinnya 175 itu kan lebih terus resikonya apa ya', ctx(20))
    expect(r.kind).toBe('topic')
    expect(r.text.split('\n')[0]).toMatch(/^Protein kamu hari ini/)
    expect(r.text).toMatch(/Ginjal/)
  })
})
