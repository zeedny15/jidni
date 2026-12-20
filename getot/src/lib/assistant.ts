// Tanya Gizi: asisten makanan yang berjalan sepenuhnya di HP (tanpa server, tanpa AI berbayar).
// Memahami kalimat bahasa Indonesia sederhana: laporan makan ("pagi udah makan nasi ayam 2 telur"),
// pertanyaan ("siang boleh makan mie instan?"), sisa target, saran, dan hapus catatan terakhir.
import { FOODS, FOOD_BY_ID, type FoodDef } from '../data/foods'
import { MEALS, type MealId } from '../data/menu'
import { sessionForDay, TARGETS } from '../data/program'
import { nutritionTotals } from './checklist'
import { hmToMin } from './dates'
import type { CheckId, DayLog, FoodEntry, FoodSlot, Settings } from './types'

export interface AskCtx {
  day: number
  log?: DayLog
  settings: Pick<Settings, 'trainStart' | 'trainEnd' | 'whey' | 'glassMl'>
  now: Date
}

export interface FoodHit { food: FoodDef; qty: number; label: string; kcal: number; protein: number; grams?: number }

export interface Reply {
  text: string
  log?: FoodEntry[]
  checks?: CheckId[]
  waterAdd?: number
  undoGroup?: number
}

const fmt = (n: number) => Math.round(n).toLocaleString('id-ID')
const fmt1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString('id-ID')

// ---------- normalisasi ----------

const SMALL: Record<string, number> = {
  nol: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9
}
const UNIT_WORDS = 'piring|bungkus|butir|gelas|potong|mangkok|mangkuk|centong|suap|kotak|biji|buah|porsi|lembar|tusuk|saji|scoop|sendok|genggam|cangkir|botol|kaleng|cup|ekor|batang|iris|sachet|ons'

export function normalize(raw: string): string {
  let t = raw.toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/(\d),(\d)/g, '$1.$2')            // 1,5 -> 1.5
    .replace(/(\d)\s*(gr|g|ml|kg)\b/g, '$1 $2')  // 100g -> 100 g
    .replace(/-/g, ' ')
  // angka dalam kata
  t = t.replace(/\b(satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan) puluh(?: (satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan))?\b/g,
    (_, a, b) => String(SMALL[a] * 10 + (b ? SMALL[b] : 0)))
  t = t.replace(/\b(satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan) belas\b/g, (_, a) => String(SMALL[a] + 10))
  t = t.replace(/\bsepuluh\b/g, '10').replace(/\bsebelas\b/g, '11').replace(/\bseratus\b/g, '100')
  t = t.replace(/\b(satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan)\b/g, (_, a) => String(SMALL[a]))
  t = t.replace(/\b(\d+) setengah\b/g, (_, a) => String(Number(a) + 0.5))
  t = t.replace(/\b(setengah|separuh|stengah)\b/g, '0.5')
  t = t.replace(new RegExp(`\\bse(${UNIT_WORDS})\\b`, 'g'), '1 $1')
  return t.replace(/[^a-z0-9.,?\s]/g, ' ').replace(/\s+/g, ' ').trim()
}

type UnitKind = 'g' | 'kg' | 'ons' | 'ml' | 'l' | 'suap' | 'piring' | 'centong' | 'scoop' | 'count'
const UNITS: Record<string, UnitKind> = {
  g: 'g', gr: 'g', gram: 'g', kg: 'kg', kilo: 'kg', ons: 'ons', ml: 'ml', mili: 'ml', liter: 'l', l: 'l',
  suap: 'suap', sendok: 'suap', piring: 'piring', centong: 'centong', scoop: 'scoop', skop: 'scoop', takar: 'scoop'
}
for (const u of UNIT_WORDS.split('|')) if (!UNITS[u]) UNITS[u] = 'count'

const CONNECT = new Set(['dan', 'sama', 'plus', 'pakai', 'pake', 'dengan', 'ama', 'terus', 'lalu', 'juga', 'aja', 'saja'])
const isNum = (t?: string) => !!t && /^\d+(\.\d+)?$/.test(t)

const ALIASES = FOODS.flatMap(f => f.aliases.map(a => ({ a, f }))).sort((x, y) => y.a.length - x.a.length)
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const ALIAS_RE = ALIASES.map(({ a, f }) => ({ re: new RegExp(`(^|\\s)${esc(a)}(?=\\s|$|\\?)`, 'g'), a, f }))

function toUnits(f: FoodDef, qty: number, unit: UnitKind, ctx?: AskCtx): { units: number; grams?: number } {
  const byGrams = (g: number) => (f.grams ? { units: g / f.grams, grams: g } : { units: g / 100, grams: g })
  switch (unit) {
    case 'g': return byGrams(qty)
    case 'kg': return byGrams(qty * 1000)
    case 'ons': return byGrams(qty * 100)
    case 'suap': return byGrams(qty * (f.suapG ?? 10))
    case 'piring': return f.id === 'nasi' ? byGrams(qty * 200) : { units: qty }
    case 'centong': return f.id === 'nasi' ? byGrams(qty * 100) : { units: qty }
    case 'scoop': {
      const sg = ctx?.settings.whey.scoopGrams
      return f.id === 'whey' && sg ? { units: (qty * sg) / (f.grams ?? 45), grams: qty * sg } : { units: qty }
    }
    case 'ml': return f.water ? { units: qty / (ctx?.settings.glassMl ?? 250) } : { units: qty / 200 }
    case 'l': return f.water ? { units: (qty * 1000) / (ctx?.settings.glassMl ?? 250) } : { units: (qty * 1000) / 200 }
    default: return { units: qty }
  }
}

function labelOf(f: FoodDef, units: number, grams: number | undefined, unit: UnitKind, qty: number) {
  if (grams !== undefined && unit !== 'count') {
    return unit === 'suap' ? `${f.name} ${fmt1(qty)} suap (±${fmt(grams)} g)` : `${f.name} ±${fmt(grams)} g`
  }
  if (f.grams && /^\d/.test(f.unit)) return `${f.name} ±${fmt(units * f.grams)} g`
  const u = f.unit.replace(/^porsi \d+ g$/, 'porsi')
  return `${f.name} ${fmt1(units)} ${u}`
}

/** Cari makanan + jumlahnya dalam satu klausa (sudah dinormalisasi). */
export function findFoods(input: string, ctx?: AskCtx): FoodHit[] {
  const clause = input.replace(/,/g, ' ')
  const taken: Array<[number, number]> = []
  const hits: Array<{ f: FoodDef; start: number; end: number }> = []
  for (const { re, a, f } of ALIAS_RE) {
    re.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = re.exec(clause))) {
      const start = m.index + m[1].length, end = start + a.length
      if (taken.some(([s, e]) => start < e && end > s)) continue
      taken.push([start, end]); hits.push({ f, start, end })
    }
  }
  hits.sort((x, y) => x.start - y.start)
  const usedNumAt = new Set<number>()
  return hits.map(({ f, start, end }) => {
    const before = clause.slice(0, start).trim().split(' ').filter(Boolean)
    const after = clause.slice(end).trim().split(' ').filter(Boolean)
    const beforeBase = clause.slice(0, start).trim().length
    let qty = 1, unit: UnitKind = 'count'
    const b1 = before[before.length - 1], b2 = before[before.length - 2]
    if (isNum(b2) && b1 && UNITS[b1] && !usedNumAt.has(beforeBase - b1.length - b2.length - 1)) {
      qty = Number(b2); unit = UNITS[b1]; usedNumAt.add(beforeBase - b1.length - b2.length - 1)
    } else if (isNum(b1) && !usedNumAt.has(beforeBase - b1.length)) {
      qty = Number(b1); usedNumAt.add(beforeBase - b1.length)
    } else if (isNum(after[0]) && (after[1] === undefined || UNITS[after[1]] || CONNECT.has(after[1]))) {
      qty = Number(after[0]); if (after[1] && UNITS[after[1]]) unit = UNITS[after[1]]
      usedNumAt.add(end + 1)
    } else if (b1 && UNITS[b1] && UNITS[b1] !== 'count') {
      unit = UNITS[b1]
    }
    if (qty <= 0 || qty > 5000) qty = 1
    const { units, grams } = toUnits(f, qty, unit, ctx)
    return { food: f, qty: units, grams, label: labelOf(f, units, grams, unit, qty), kcal: f.kcal * units, protein: f.protein * units }
  })
}

// ---------- maksud & waktu ----------

const Q_RE = /\b(boleh|bolehkah|apakah|apa boleh|bisa gak|bisa nggak|bisa ga|bisa enggak|gimana|bagaimana|aman|oke gak|oke nggak|ok gak|masih boleh|kalau|kalo|klo|mau|pengen|pingin|pengin|ingin|sebaiknya|lebih baik|gak papa|nggak papa|ga papa|gapapa|ngga papa|cocok|baik gak|bagus gak|apa lebih)\b/
const R_RE = /\b(sudah|udah|udh|dah|tadi|barusan|habis makan|abis makan|baru makan|baru saja|baru aja|sempat|sempet|telah|aku makan|saya makan|aku minum|saya minum|catat|makan)\b/
const STATUS_RE = /\b(sisa|kurang berapa|kurang apa|total|rekap|sudah berapa|udah berapa|berapa protein|berapa kalori|protein hari ini|kalori hari ini|cukup belum|sudah cukup|udah cukup|sejauh ini|status)\b/
const SUGGEST_RE = /\b(makan apa|minum apa|saran|rekomendasi|enaknya apa|harus makan|sebaiknya makan apa|apa yang harus|menu apa)\b/
const UNDO_RE = /\b(hapus|batal|batalkan|salah catat|ralat|undo)\b/
const HELP_RE = /\b(bantuan|bisa apa|cara pakai|help|caranya)\b/

const SLOT_NAME: Record<Exclude<FoodSlot, null>, string> = {
  breakfast: 'sarapan', snack: 'snack pagi', lunch: 'makan siang', preworkout: 'makan sebelum latihan', postworkout: 'sesudah latihan', dinner: 'makan malam'
}

/** Waktu makan dari kata di kalimat; undefined bila tidak disebut. */
function explicitSlot(clause: string, ctx: AskCtx): FoodSlot | undefined {
  const training = sessionForDay(ctx.day).training
  if (/\b(habis|abis|setelah|sesudah|pasca|selesai|kelar|beres) (latihan|olahraga|gym|nge gym|ngegym|workout|olah raga)\b/.test(clause)) return 'postworkout'
  if (/\b(sebelum|pra) (latihan|olahraga|gym|workout|olah raga)\b/.test(clause)) return training ? 'preworkout' : null
  if (/\b(sarapan|pagi)\b/.test(clause)) return 'breakfast'
  if (/\b(snack|camilan|cemilan|ngemil|nyemil)\b/.test(clause)) return null
  if (/\bsiang\b/.test(clause)) return 'lunch'
  if (/\bsore\b/.test(clause)) return training ? 'preworkout' : null
  if (/\bmalam\b/.test(clause)) return 'dinner'
  return undefined
}

/** Waktu makan menurut jam sekarang. */
function clockSlot(ctx: AskCtx): FoodSlot {
  const training = sessionForDay(ctx.day).training
  const m = ctx.now.getHours() * 60 + ctx.now.getMinutes()
  const tS = hmToMin(ctx.settings.trainStart), tE = hmToMin(ctx.settings.trainEnd)
  if (m < 10 * 60) return 'breakfast'
  if (m < 12 * 60) return 'snack'
  if (m < 15 * 60) return 'lunch'
  if (training) {
    if (m < tS) return 'preworkout'
    if (m < tE + 90) return 'postworkout'
    return 'dinner'
  }
  return m < 18 * 60 ? null : 'dinner'
}

export function slotOf(clause: string, ctx: AskCtx): FoodSlot {
  const e = explicitSlot(clause, ctx)
  return e === undefined ? clockSlot(ctx) : e
}

const CHECK_OF: Partial<Record<Exclude<FoodSlot, null>, CheckId>> = {
  breakfast: 'breakfast', snack: 'snack', lunch: 'lunch', preworkout: 'preworkout', dinner: 'dinner'
}

/** Pecah kalimat jadi klausa; tandai klausa yang diakhiri tanda tanya. */
function clauses(raw: string): Array<{ text: string; q: boolean }> {
  const out: Array<{ text: string; q: boolean }> = []
  const parts = raw.split(/(\?|[!;]|(?<!\d)[.,](?!\d)|\b(?:terus|trus|lalu|kemudian|habis itu|abis itu|setelah itu|sesudah itu|tapi|tetapi|nah|sekarang)\b)/)
  let cur = ''
  for (const p of parts) {
    if (p === undefined) continue
    if (p === '?') { if (cur.trim()) out.push({ text: cur.trim(), q: true }); cur = ''; continue }
    if (/^([!;.,]|terus|trus|lalu|kemudian|habis itu|abis itu|setelah itu|sesudah itu|tapi|tetapi|nah|sekarang)$/.test(p)) {
      if (cur.trim()) out.push({ text: cur.trim(), q: false })
      cur = p === 'sekarang' ? 'sekarang ' : ''
      continue
    }
    cur += p
  }
  if (cur.trim()) out.push({ text: cur.trim(), q: false })
  return out
}

// ---------- perhitungan ----------

function totalsOf(ctx: AskCtx, extra: FoodEntry[] = []) {
  const log = ctx.log
  return nutritionTotals(ctx.day, log?.checks ?? {}, ctx.settings.whey, [...(log?.foods ?? []), ...extra])
}

/** Menu yang belum dimakan dan belum lewat waktunya hari ini. */
function remainingMenu(ctx: AskCtx, skip: FoodSlot[] = []) {
  const training = sessionForDay(ctx.day).training
  const m = ctx.now.getHours() * 60 + ctx.now.getMinutes()
  const logged = new Set((ctx.log?.foods ?? []).map(f => f.slot))
  const checks = ctx.log?.checks ?? {}
  const ids: MealId[] = ['breakfast', 'snack', 'lunch', ...(training ? ['preworkout' as MealId] : []), 'dinner']
  const end: Record<MealId, number> = { breakfast: 10 * 60, snack: 12 * 60, lunch: 15 * 60, preworkout: hmToMin(ctx.settings.trainStart), postworkout: 24 * 60, dinner: 23 * 60 }
  return ids.filter(id => !checks[id as CheckId] && !logged.has(id) && !skip.includes(id) && m < end[id]).map(id => {
    const meal = MEALS[id]
    return { id, label: meal.label, kcal: meal.foods.reduce((a, f) => a + f.kcal, 0), protein: meal.foods.reduce((a, f) => a + f.protein, 0), foods: meal.foods.map(f => f.name).join(', ') }
  })
}

let seq = 0
const newId = () => `${Date.now().toString(36)}-${(seq++).toString(36)}`

function toEntries(hits: FoodHit[], slot: FoodSlot, group: number): FoodEntry[] {
  return hits.filter(h => !h.food.water).map(h => ({
    id: newId(), foodId: h.food.id, label: h.label, qty: Math.round(h.qty * 100) / 100,
    kcal: Math.round(h.kcal), protein: Math.round(h.protein * 10) / 10, slot, ts: Date.now(), group
  }))
}

const itemsLine = (hits: FoodHit[]) => hits.filter(h => !h.food.water)
  .map(h => `${h.label}: ${fmt(h.kcal)} kkal, ${fmt1(h.protein)} g protein`).join('; ')

function gapLine(after: { kcal: number; protein: number }) {
  const pGap = TARGETS.proteinMin - after.protein, kGap = TARGETS.kcalMin - after.kcal
  if (pGap <= 0 && kGap <= 0) return 'Target minimal protein dan kalori hari ini sudah tercapai.'
  const parts: string[] = []
  if (pGap > 0) parts.push(`${fmt(pGap)} g protein`)
  else parts.push('protein sudah cukup')
  if (kGap > 0) parts.push(`${fmt(kGap)} kkal`)
  return `Untuk target minimal masih kurang ${parts.join(' dan ')}.`
}

function customEntry(text: string): FoodHit | null {
  const k = text.match(/(\d+(?:\.\d+)?)\s*(?:kkal|kalori|kcal|kal)\b/)
  const p = text.match(/(\d+(?:\.\d+)?)\s*(?:g|gr|gram)?\s*protein\b/) ?? text.match(/protein\s*(\d+(?:\.\d+)?)/)
  if (!k && !p) return null
  const kcal = k ? Number(k[1]) : 0, protein = p ? Number(p[1]) : 0
  const f: FoodDef = { id: 'lainnya', name: 'Makanan lain', aliases: [], unit: 'porsi', kcal, protein }
  return { food: f, qty: 1, label: `Makanan lain (${fmt(kcal)} kkal, ${fmt1(protein)} g)`, kcal, protein }
}

// ---------- jawaban ----------

function answerAsk(hits: FoodHit[], slot: FoodSlot, ctx: AskCtx): string {
  if (hits.every(h => h.food.water)) return 'Boleh banget. Air putih tidak perlu dibatasi; targetmu 2,5 sampai 3 liter sehari.'
  const before = totalsOf(ctx)
  const addK = hits.reduce((a, h) => a + h.kcal, 0), addP = hits.reduce((a, h) => a + h.protein, 0)
  const after = { kcal: before.kcal + addK, protein: before.protein + addP }
  const rest = remainingMenu(ctx, slot ? [slot] : [])
  const proj = { kcal: after.kcal + rest.reduce((a, r) => a + r.kcal, 0), protein: after.protein + rest.reduce((a, r) => a + r.protein, 0) }
  const notes: string[] = []
  let verdict = 'Boleh.'
  if (after.protein > TARGETS.proteinMax + 15) verdict = `Boleh, tapi protein hari ini jadi sekitar ${fmt(after.protein)} g, di atas target ${TARGETS.proteinMax} g. Kurangi lauk di makan berikutnya.`
  else if (after.kcal > TARGETS.kcalMax + 400) verdict = `Sebaiknya setengah porsi saja: kalori hari ini jadi sekitar ${fmt(after.kcal)} kkal, jauh di atas target ${fmt(TARGETS.kcalMax)}.`
  else if (proj.protein > TARGETS.proteinMax + 15) notes.push(`Kalau sisa menu hari ini tetap dimakan, protein jadi sekitar ${fmt(proj.protein)} g. Kecilkan lauk di makan berikutnya supaya tetap di ${TARGETS.proteinMin}-${TARGETS.proteinMax} g.`)
  const training = sessionForDay(ctx.day).training
  const m = ctx.now.getHours() * 60 + ctx.now.getMinutes()
  const tS = hmToMin(ctx.settings.trainStart)
  const heavy = hits.some(h => h.food.heavy || h.food.fried) || addK > 450
  if (training && heavy && (slot === 'preworkout' || (tS - m > 0 && tS - m < 120))) notes.push(`Latihan jam ${ctx.settings.trainStart}: makanan berat sebaiknya 1,5 sampai 2 jam sebelumnya. Kalau sudah dekat, cukup pisang.`)
  if (hits.some(h => h.food.salty)) notes.push('Natriumnya tinggi: jangan habiskan kuahnya dan tambah air putih.')
  if (hits.some(h => h.food.fried)) notes.push('Gorengan: boleh sesekali, jangan tiap hari.')
  if (hits.some(h => h.food.sweet)) notes.push('Tinggi gula: sesekali saja.')
  if (hits.some(h => h.food.estimate)) notes.push('Kalori L-Men masih perkiraan, cek tabel gizi di kotaknya.')
  return [
    `${verdict} ${itemsLine(hits)}.`,
    `Setelah itu total hari ini sekitar ${fmt(after.kcal)} kkal dan ${fmt1(after.protein)} g protein. ${gapLine(after)}`,
    ...notes,
    rest.length ? `Sisa menu hari ini: ${rest.map(r => `${r.label.toLowerCase()} (${fmt(r.kcal)} kkal, ${fmt1(r.protein)} g)`).join(', ')}.` : ''
  ].filter(Boolean).join(' ')
}

function answerStatus(ctx: AskCtx): string {
  const t = totalsOf(ctx)
  const rest = remainingMenu(ctx)
  const foods = ctx.log?.foods ?? []
  return [
    `Hari ini sudah sekitar ${fmt(t.kcal)} kkal dan ${fmt1(t.protein)} g protein. Target ${fmt(TARGETS.kcalMin)}-${fmt(TARGETS.kcalMax)} kkal dan ${TARGETS.proteinMin}-${TARGETS.proteinMax} g protein.`,
    gapLine(t),
    foods.length ? `Yang kamu laporkan: ${foods.map(f => f.label).join(', ')}.` : '',
    rest.length ? `Sisa menu: ${rest.map(r => `${r.label.toLowerCase()} (${fmt(r.kcal)} kkal, ${fmt1(r.protein)} g)`).join(', ')}.` : ''
  ].filter(Boolean).join(' ')
}

function answerSuggest(ctx: AskCtx): string {
  const t = totalsOf(ctx)
  const rest = remainingMenu(ctx)
  const proj = { kcal: t.kcal + rest.reduce((a, r) => a + r.kcal, 0), protein: t.protein + rest.reduce((a, r) => a + r.protein, 0) }
  const out: string[] = []
  if (rest.length) out.push(`Ikuti sisa menu: ${rest.map(r => `${r.label.toLowerCase()}: ${r.foods}`).join('. ')}.`)
  const pGap = TARGETS.proteinMin - proj.protein, kGap = TARGETS.kcalMin - proj.kcal
  if (pGap > 0) out.push(`Protein masih kurang sekitar ${fmt(pGap)} g: tambah ayam dada 100 g (25 g), ikan 100 g (20 g), atau 2 telur (13 g).`)
  if (kGap > 250) out.push(`Kalori masih kurang sekitar ${fmt(kGap)} kkal: tambah nasi 1 porsi (195 kkal), atau roti 2 lembar dengan selai kacang dan pisang (320 kkal).`)
  if (pGap <= 0 && kGap <= 250) out.push(rest.length ? 'Dengan sisa menu itu target hari ini tercapai.' : 'Target hari ini sudah tercapai. Cukup air putih dan tidur cukup.')
  return out.join(' ')
}

export const HELP_TEXT = 'Kamu bisa lapor makanan, misalnya: "pagi aku udah makan nasi, ayam 15 suap, dan 2 telur". ' +
  'Atau tanya: "siang boleh makan mie instan plus telur?". Bisa juga: "sisa protein berapa", "saran makan malam", atau "hapus yang terakhir". ' +
  'Makanan yang belum dikenal bisa dicatat dengan angka dari labelnya, misalnya "catat 250 kkal 12 gram protein".'

/** Jawab satu pesan. Fungsi murni: tidak menyentuh database. */
export function answer(raw: string, ctx: AskCtx): Reply {
  const text = normalize(raw)
  if (!text) return { text: HELP_TEXT }
  const hasQ = raw.includes('?') || Q_RE.test(text)

  if (UNDO_RE.test(text)) {
    const foods = ctx.log?.foods ?? []
    if (!foods.length) return { text: 'Belum ada catatan makanan hari ini yang bisa dihapus.' }
    const g = foods[foods.length - 1].group
    const gone = foods.filter(f => f.group === g)
    return { text: `Catatan terakhir dihapus: ${gone.map(f => f.label).join(', ')}. Centang checklist tidak diubah.`, undoGroup: g }
  }

  const parts = clauses(text)
  const perClause = parts.map(c => ({ ...c, hits: findFoods(c.text, ctx) }))
  const anyFood = perClause.some(c => c.hits.length)

  if (!anyFood) {
    const custom = customEntry(text)
    if (custom) {
      const slot = slotOf(text, ctx)
      if (hasQ && !/\bcatat\b/.test(text)) return { text: answerAsk([custom], slot, ctx) }
      const group = Date.now()
      const log = toEntries([custom], slot, group)
      const after = totalsOf(ctx, log)
      const check = slot ? CHECK_OF[slot] : undefined
      return { text: `Oke, dicatat: ${custom.label}. Total hari ini sekitar ${fmt(after.kcal)} kkal dan ${fmt1(after.protein)} g protein. ${gapLine(after)}`, log, checks: check ? [check] : [] }
    }
    if (SUGGEST_RE.test(text)) return { text: answerSuggest(ctx) }
    if (STATUS_RE.test(text) || /\b(protein|kalori)\b/.test(text)) return { text: answerStatus(ctx) }
    if (HELP_RE.test(text)) return { text: HELP_TEXT }
    return { text: 'Maaf, aku belum mengenali makanannya. Coba sebut nama makanannya dengan jelas, misalnya nasi, ayam, telur, tempe, mie instan, atau whey. ' +
      'Kalau makanannya tidak ada di daftar, sebut angka dari labelnya: "catat 250 kkal 12 gram protein".' }
  }

  const group = Date.now()
  const logged: FoodEntry[] = []
  const checks = new Set<CheckId>()
  let waterAdd = 0
  const reports: string[] = []
  const asks: string[] = []
  const lastIdx = perClause.length - 1
  const bySlot = new Map<string, { slot: FoodSlot; hits: FoodHit[] }>()
  let carry: FoodSlot | undefined   // kata waktu terbawa ke klausa laporan berikutnya ("pagi: nasi, ayam, telur")
  perClause.forEach((c, i) => {
    const ex = explicitSlot(c.text, ctx)
    if (!c.hits.length) { if (ex !== undefined) carry = ex; return }
    const cq = c.q || Q_RE.test(c.text)
    const cr = R_RE.test(c.text) && !/\b(mau|pengen|pingin|ingin|boleh)\b/.test(c.text)
    const isAsk = cq || (!cr && hasQ && i === lastIdx)
    const slot = ex !== undefined ? ex : (!isAsk && carry !== undefined ? carry : clockSlot(ctx))
    if (!isAsk) carry = slot
    if (isAsk) {
      asks.push(answerAsk(c.hits, slot, { ...ctx, log: { ...(ctx.log ?? { day: ctx.day, date: '', checks: {}, water: 0, warmup: [] }), foods: [...(ctx.log?.foods ?? []), ...logged] } }))
      return
    }
    const entries = toEntries(c.hits, slot, group)
    logged.push(...entries)
    for (const h of c.hits) if (h.food.water) waterAdd += Math.max(1, Math.round(h.qty))
    if (entries.length && slot && CHECK_OF[slot]) checks.add(CHECK_OF[slot]!)
    if (c.hits.some(h => h.food.id === 'whey')) checks.add('whey')
    const key = String(slot)
    const g = bySlot.get(key) ?? { slot, hits: [] }
    g.hits.push(...c.hits.filter(h => !h.food.water)); bySlot.set(key, g)
  })
  for (const { slot, hits } of bySlot.values()) {
    if (hits.length) reports.push(`Oke, dicatat untuk ${slot ? SLOT_NAME[slot] : 'camilan tambahan'}: ${itemsLine(hits)}.`)
  }
  if (waterAdd) reports.push(`Air putih +${waterAdd} gelas dicatat.`)
  if (logged.length && !asks.length) {
    const after = totalsOf(ctx, logged)
    reports.push(`Total hari ini sekitar ${fmt(after.kcal)} kkal dan ${fmt1(after.protein)} g protein. ${gapLine(after)}`)
  }
  return { text: [...reports, ...asks].join(' '), log: logged.length ? logged : undefined, checks: [...checks], waterAdd: waterAdd || undefined }
}

export const foodName = (id: string) => FOOD_BY_ID[id]?.name ?? id
