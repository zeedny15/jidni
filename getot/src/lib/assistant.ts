// Tanya Gizi: asisten makanan yang berjalan sepenuhnya di HP (tanpa server, tanpa AI berbayar).
// Memahami kalimat bahasa Indonesia sederhana: laporan makan ("pagi udah makan nasi ayam 2 telur"),
// pertanyaan ("siang boleh makan mie instan?"), sisa target, saran, dan hapus catatan terakhir.
import { FOODS, FOOD_BY_ID, type FoodDef } from '../data/foods'
import { MEALS, type MealId } from '../data/menu'
import { sessionForDay, TARGETS } from '../data/program'
import { nutritionTotals } from './checklist'
import { hmToMin } from './dates'
import type { CheckId, DayLog, FoodEntry, FoodSlot, Settings } from './types'
import { COMPARE_RE, findTopic, SPLIT_RE } from './knowledge'

export interface AskCtx {
  day: number
  log?: DayLog
  settings: Pick<Settings, 'trainStart' | 'trainEnd' | 'whey' | 'glassMl'>
  now: Date
  rand?: () => number      // untuk variasi kalimat (bisa dipatok saat uji)
}

export interface FoodHit { food: FoodDef; qty: number; label: string; kcal: number; protein: number; grams?: number }

/** Potret angka untuk grafik di gelembung chat. */
export interface ChartSnap { p: number; k: number; addP?: number; addK?: number }

export interface Reply {
  text: string
  speech: string           // versi singkat yang dibacakan
  chart?: ChartSnap
  log?: FoodEntry[]
  checks?: CheckId[]
  waterAdd?: number
  undoGroup?: number
  /** Jenis jawaban. topic/unknown/help boleh diserahkan ke asisten AI bila tersambung. */
  kind?: 'food' | 'status' | 'suggest' | 'compare' | 'topic' | 'unknown' | 'help' | 'undo'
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

// ---------- gaya bicara ----------

const pick = <T,>(ctx: AskCtx, arr: T[]): T => arr[Math.floor((ctx.rand ?? Math.random)() * arr.length) % arr.length]
const EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu
const say = (t: string) => t.replace(EMOJI, '').replace(/\s+/g, ' ').trim()

const items = (hits: FoodHit[]) => hits.filter(h => !h.food.water)
  .map(h => `${h.label} (${fmt(h.kcal)} kkal, ${fmt1(h.protein)} g protein)`).join(', ')
const sumOf = (hits: FoodHit[]) => ({ kcal: hits.reduce((a, h) => a + h.kcal, 0), protein: hits.reduce((a, h) => a + h.protein, 0) })

const RISK = {
  pHigh: 'Risiko kelebihan protein: nggak bikin otot tumbuh lebih cepat. Sisanya dipakai jadi energi, atau disimpan jadi lemak kalau kalorimu juga lebih. Ginjal kerja lebih keras (pada orang sehat umumnya aman, asal minum air lebih banyak), dan perut bisa kembung.',
  pLow: 'Risiko kurang protein: pemulihan otot jadi lambat, badan lebih pegal, dan beban latihan susah naik. Ototnya juga jadi susah nambah.',
  kHigh: 'Risiko kelebihan kalori: bikin berat naik lebih cepat dari 0,5 kg per minggu, dan kelebihannya cenderung jadi lemak, bukan otot.',
  kLow: 'Risiko kurang kalori: berat badan susah naik dan tenaga buat latihan bisa drop.'
}

function proteinLine(ctx: AskCtx, p: number, prefix = 'Protein kamu') {
  const { proteinMin: min, proteinMax: max } = TARGETS
  if (p < min) return pick(ctx, [
    `${prefix} ${fmt1(p)} g. Kurang ${fmt(min - p)} g lagi buat tembus ${min} g, ayo dikejar! 💪`,
    `${prefix} ${fmt1(p)} g, tinggal ${fmt(min - p)} g lagi menuju ${min} g. Dikit lagi! 💪`
  ])
  if (p <= max) return pick(ctx, [
    `${prefix} ${fmt1(p)} g, udah masuk target ${min}-${max} g. Mantap! 🎯`,
    `${prefix} ${fmt1(p)} g. Target ${min}-${max} g tercapai, keren! 🎯`
  ])
  return `${prefix} ${fmt1(p)} g, lewat ${fmt(p - max)} g dari batas ${max} g. ⚠️`
}

function kcalLine(k: number) {
  const { kcalMin: min, kcalMax: max } = TARGETS
  if (k < min) return `Kalori ${fmt(k)} kkal, masih kurang ${fmt(min - k)} kkal dari target ${fmt(min)}.`
  if (k <= max) return `Kalori ${fmt(k)} kkal, pas di target. 👌`
  return `Kalori ${fmt(k)} kkal, lewat ${fmt(k - max)} kkal dari target ${fmt(max)}.`
}

const restLine = (rest: ReturnType<typeof remainingMenu>) =>
  rest.length ? `Sisa menu hari ini: ${rest.map(r => `${r.label.toLowerCase()} (${fmt(r.kcal)} kkal, ${fmt1(r.protein)} g)`).join(', ')}.` : ''

/** Apakah hari ini kemungkinan berakhir kurang protein/kalori walau sisa menu dimakan? */
function shortfall(ctx: AskCtx, t: { kcal: number; protein: number }, rest: ReturnType<typeof remainingMenu>) {
  const late = ctx.now.getHours() >= 17
  const proj = { kcal: t.kcal + rest.reduce((a, r) => a + r.kcal, 0), protein: t.protein + rest.reduce((a, r) => a + r.protein, 0) }
  return { p: late && proj.protein < TARGETS.proteinMin, k: late && proj.kcal < TARGETS.kcalMin, proj }
}

function customEntry(text: string): FoodHit | null {
  const k = text.match(/(\d+(?:\.\d+)?)\s*(?:kkal|kalori|kcal|kal)\b/)
  const p = text.match(/(\d+(?:\.\d+)?)\s*(?:g|gr|gram)?\s*protein\b/) ?? text.match(/protein\s*(\d+(?:\.\d+)?)/)
  if (!k && !p) return null
  const kcal = k ? Number(k[1]) : 0, protein = p ? Number(p[1]) : 0
  const f: FoodDef = { id: 'lainnya', name: 'Makanan lain', aliases: [], unit: 'porsi', kcal, protein }
  return { food: f, qty: 1, label: 'Makanan lain', kcal, protein }
}

interface Part { text: string; speech: string; chart?: ChartSnap }

// ---------- jawaban ----------

function answerAsk(hits: FoodHit[], slot: FoodSlot, ctx: AskCtx): Part {
  if (hits.every(h => h.food.water)) {
    const t = pick(ctx, ['Boleh banget! 💧', 'Boleh dong! 💧']) + ' Air putih nggak perlu dibatasi, targetmu 2,5 sampai 3 liter sehari.'
    return { text: t, speech: say(t) }
  }
  const before = totalsOf(ctx)
  const add = sumOf(hits)
  const after = { kcal: before.kcal + add.kcal, protein: before.protein + add.protein }
  const rest = remainingMenu(ctx, slot ? [slot] : [])
  const sf = shortfall(ctx, after, rest)
  const overP = after.protein - TARGETS.proteinMax, overK = after.kcal - TARGETS.kcalMax
  const training = sessionForDay(ctx.day).training
  const m = ctx.now.getHours() * 60 + ctx.now.getMinutes()
  const tS = hmToMin(ctx.settings.trainStart)
  const heavyPre = training && (hits.some(h => h.food.heavy || h.food.fried) || add.kcal > 450) && (slot === 'preworkout' || (tS - m > 0 && tS - m < 120))

  const level = overP > 30 || overK > 500 ? 'no' : overP > 0 || overK > 200 || heavyPre ? 'warn' : 'ok'
  const verdict = level === 'no' ? pick(ctx, ['Jangan dulu ya. ✋', 'Mending jangan dulu. ✋'])
    : level === 'warn' ? pick(ctx, ['Boleh, tapi ada catatannya ya. ⚠️', 'Boleh, asal hati-hati ya. ⚠️'])
      : pick(ctx, ['Boleh! ✅', 'Boleh banget! 👍', 'Boleh dong! 😄'])

  const lines: string[] = [verdict, `${items(hits)}.`, proteinLine(ctx, after.protein, 'Kalau dimakan, protein kamu jadi'), kcalLine(after.kcal)]
  const speech: string[] = [verdict, `Kalau dimakan, protein kamu jadi ${fmt(after.protein)} gram.`]
  if (overP > 0) { lines.push(RISK.pHigh); speech.push('Itu lewat batas, kelebihan protein nggak bikin otot lebih cepat tumbuh, malah bisa jadi lemak dan bikin ginjal kerja lebih keras.') }
  if (overK > 200) { lines.push(RISK.kHigh); speech.push('Kalorinya juga kebanyakan, bisa jadi lemak.') }
  if (level === 'no') lines.push(overK > 500 ? 'Kalau tetap pengen, ambil setengah porsi aja ya.' : 'Kalau tetap pengen, pilih yang rendah protein, misalnya nasi dan sayur, atau kurangi lauknya.')
  if (overP <= 0 && sf.p) { lines.push(RISK.pLow, 'Tambah lauk ya: ayam dada 100 g (25 g) atau 2 telur (13 g).'); speech.push('Hari ini masih berisiko kurang protein, tambah lauk ya.') }
  if (overK <= 200 && sf.k) lines.push(RISK.kLow)
  if (heavyPre) { lines.push(`Kamu latihan jam ${ctx.settings.trainStart}. Makanan berat sebaiknya 1,5 sampai 2 jam sebelumnya biar nggak begah. Kalau udah mepet, cukup pisang. 🍌`); speech.push('Tapi jangan terlalu mepet sama jam latihan ya.') }
  if (hits.some(h => h.food.salty)) lines.push('Natriumnya tinggi, jadi kuahnya jangan dihabisin dan banyakin air putih ya. 🧂')
  if (hits.some(h => h.food.fried)) lines.push('Gorengan boleh sesekali aja, jangan tiap hari. 🍤')
  if (hits.some(h => h.food.sweet)) lines.push('Gulanya tinggi, sesekali aja ya. 🍬')
  if (hits.some(h => h.food.estimate)) lines.push('Kalori L-Men masih perkiraan, cek tabel gizi di kotaknya ya.')
  const r = restLine(rest); if (r) lines.push(r)
  return { text: lines.join('\n'), speech: say(speech.join(' ')), chart: { p: before.protein, k: before.kcal, addP: add.protein, addK: add.kcal } }
}

function reportPart(ctx: AskCtx, groups: Array<{ slot: FoodSlot; hits: FoodHit[] }>, waterAdd: number, logged: FoodEntry[]): Part {
  const opener = pick(ctx, ['Sip, udah aku catat! 📝', 'Mantap, masuk catatan! 📝', 'Oke, tercatat ya! 📝'])
  const lines: string[] = [opener]
  for (const g of groups) if (g.hits.length) lines.push(`${g.slot ? SLOT_NAME[g.slot][0].toUpperCase() + SLOT_NAME[g.slot].slice(1) : 'Camilan tambahan'}: ${items(g.hits)}.`)
  if (waterAdd) lines.push(`Air putih +${waterAdd} gelas. 💧`)
  const speech: string[] = [opener]
  if (!logged.length) return { text: lines.join('\n'), speech: say(speech.join(' ')) }
  const t = totalsOf(ctx, logged)
  const rest = remainingMenu({ ...ctx, log: { ...(ctx.log ?? { day: ctx.day, date: '', checks: {}, water: 0, warmup: [] }), foods: [...(ctx.log?.foods ?? []), ...logged] } })
  const sf = shortfall(ctx, t, rest)
  const pl = proteinLine(ctx, t.protein)
  lines.push(pl, kcalLine(t.kcal)); speech.push(say(pl))
  if (t.protein > TARGETS.proteinMax) { lines.push(RISK.pHigh); speech.push('Udah lewat batas protein ya, sisa hari ini kurangi lauk.') }
  else if (sf.p) { lines.push(RISK.pLow); speech.push('Kalau begini terus, hari ini bakal kurang protein. Tambah lauk ya.') }
  if (t.kcal > TARGETS.kcalMax + 200) lines.push(RISK.kHigh)
  else if (sf.k) lines.push(RISK.kLow)
  return { text: lines.join('\n'), speech: say(speech.join(' ')), chart: { p: t.protein, k: t.kcal } }
}

function answerStatus(ctx: AskCtx): Part {
  const t = totalsOf(ctx)
  const rest = remainingMenu(ctx)
  const sf = shortfall(ctx, t, rest)
  const foods = ctx.log?.foods ?? []
  const pl = proteinLine(ctx, t.protein, 'Protein kamu hari ini')
  const lines = [pl, kcalLine(t.kcal)]
  if (t.protein > TARGETS.proteinMax) lines.push(RISK.pHigh)
  else if (sf.p) lines.push(RISK.pLow)
  if (t.kcal > TARGETS.kcalMax + 200) lines.push(RISK.kHigh)
  else if (sf.k) lines.push(RISK.kLow)
  if (foods.length) lines.push(`Yang kamu laporkan: ${foods.map(f => f.label).join(', ')}.`)
  const r = restLine(rest); if (r) lines.push(r)
  if (!sf.p && t.protein < TARGETS.proteinMin && rest.length) lines.push('Kalau sisa menu dimakan, target aman kok. 😉')
  return { text: lines.join('\n'), speech: say(`${pl} ${kcalLine(t.kcal)}`), chart: { p: t.protein, k: t.kcal } }
}

function answerSuggest(ctx: AskCtx): Part {
  const t = totalsOf(ctx)
  const rest = remainingMenu(ctx)
  const { proj } = shortfall(ctx, t, rest)
  const lines: string[] = []
  if (rest.length) lines.push(`Ikutin sisa menu aja ya: ${rest.map(r => `${r.label.toLowerCase()}: ${r.foods}`).join('. ')}. 🍽️`)
  const pGap = TARGETS.proteinMin - proj.protein, kGap = TARGETS.kcalMin - proj.kcal
  if (pGap > 0) lines.push(`Proteinnya masih kurang sekitar ${fmt(pGap)} g. Tambah ayam dada 100 g (25 g), ikan 100 g (20 g), atau 2 telur (13 g). 🍗`)
  if (kGap > 250) lines.push(`Kalorinya masih kurang sekitar ${fmt(kGap)} kkal. Tambah nasi 1 porsi (195 kkal), atau roti 2 lembar pakai selai kacang plus pisang (320 kkal). 🍌`)
  if (pGap <= 0 && kGap <= 250) lines.push(rest.length ? 'Dengan sisa menu itu, target hari ini tercapai. Gas! 🔥' : 'Target hari ini udah tercapai! Tinggal minum air dan tidur cukup. 😴')
  return { text: lines.join('\n'), speech: say(lines.slice(0, 2).join(' ')), chart: { p: t.protein, k: t.kcal } }
}

function answerCompare(sides: FoodHit[][], ctx: AskCtx): Part {
  const before = totalsOf(ctx)
  const opts = sides.map(h => {
    const v = sumOf(h)
    const flags = h.filter(x => x.food.fried || x.food.salty || x.food.sweet).length
    return { hits: h, name: h.map(x => x.label).join(' + '), ...v, dens: v.kcal ? v.protein / v.kcal * 100 : 0, flags }
  })
  const pNeed = TARGETS.proteinMin - before.protein
  const kRoom = TARGETS.kcalMax - before.kcal
  const score = (o: typeof opts[number]) => {
    let s = o.dens * 2 - o.flags * 3
    if (pNeed > 0) s += Math.min(o.protein, pNeed) * 0.6          // masih butuh protein: yang proteinnya banyak menang
    else s -= Math.max(0, before.protein + o.protein - TARGETS.proteinMax) * 0.5
    if (kRoom < o.kcal) s -= (o.kcal - Math.max(kRoom, 0)) / 40     // kalori mepet: yang ringan menang
    else if (before.kcal < TARGETS.kcalMin) s += Math.min(o.kcal, TARGETS.kcalMin - before.kcal) / 150
    return s
  }
  const ranked = [...opts].sort((a, b) => score(b) - score(a))
  const win = ranked[0], lose = ranked[1]
  const why: string[] = []
  if (pNeed > 0 && win.protein > lose.protein + 2) why.push(`proteinnya lebih banyak (${fmt1(win.protein)} g vs ${fmt1(lose.protein)} g), dan kamu masih kurang ${fmt(pNeed)} g hari ini`)
  else if (win.dens > lose.dens + 1) why.push(`proteinnya lebih padat per kalori`)
  if (kRoom < lose.kcal && win.kcal < lose.kcal) why.push(`kalorinya lebih ringan (${fmt(win.kcal)} vs ${fmt(lose.kcal)} kkal), pas buat sisa jatah kalorimu`)
  else if (before.kcal < TARGETS.kcalMin && win.kcal > lose.kcal + 50) why.push(`kalorinya lebih banyak, bantu kejar target ${fmt(TARGETS.kcalMin)} kkal`)
  if (lose.flags > win.flags) why.push(`lebih sehat, karena ${lose.name.toLowerCase()} digoreng, asin, atau manis`)
  if (!why.length) why.push('nilai gizinya sedikit lebih pas buat target kamu hari ini')
  const head = pick(ctx, [`Mending ${win.name}! ✅`, `Pilih ${win.name} aja! 👍`])
  const lines = [head, `Soalnya ${why.join(', dan ')}.`,
    ...opts.map(o => `• ${o.name}: ${fmt(o.kcal)} kkal, ${fmt1(o.protein)} g protein${o.flags ? ' (goreng/asin/manis)' : ''}`)]
  if (Math.abs(score(win) - score(lose)) < 2) lines.push('Bedanya tipis kok, jadi yang mana pun masih oke. 😄')
  const after = before.protein + win.protein
  lines.push(proteinLine(ctx, after, `Kalau pilih ${win.name.toLowerCase()}, protein kamu jadi`))
  if (after > TARGETS.proteinMax) lines.push(RISK.pHigh)
  return { text: lines.join('\n'), speech: say(`${head} Soalnya ${why[0]}.`), chart: { p: before.protein, k: before.kcal, addP: win.protein, addK: win.kcal } }
}

export const HELP_TEXT = 'Kamu bisa lapor makanan, misalnya: "pagi aku udah makan nasi, ayam 15 suap, dan 2 telur". ' +
  'Atau tanya: "siang boleh makan mie instan plus telur?". Bisa juga: "sisa protein berapa", "saran makan malam", atau "hapus yang terakhir". ' +
  'Makanan yang belum dikenal bisa dicatat dengan angka dari labelnya, misalnya "catat 250 kkal 12 gram protein".'

const plain = (t: string, kind?: Reply['kind']): Reply => ({ text: t, speech: say(t), kind })
const STRONG_RE = /(risiko|resiko|bahaya|efek samping|efeknya|dampak|akibat|kelebihan|kekurangan|kebanyakan|kenapa|mengapa)/

/** Jawab satu pesan. Fungsi murni: tidak menyentuh database. */
export function answer(raw: string, ctx: AskCtx): Reply {
  const text = normalize(raw)
  if (!text) return plain(HELP_TEXT, 'help')
  const hasQ = raw.includes('?') || Q_RE.test(text)

  if (UNDO_RE.test(text)) {
    const foods = ctx.log?.foods ?? []
    if (!foods.length) return plain('Belum ada catatan makanan hari ini yang bisa dihapus. 🙂')
    const g = foods[foods.length - 1].group
    const gone = foods.filter(f => f.group === g)
    return { ...plain(`Oke, udah aku hapus: ${gone.map(f => f.label).join(', ')}. 🗑️ Centang di checklist nggak aku ubah ya.`, 'undo'), undoGroup: g }
  }

  // Pertanyaan umum (risiko, kenapa, perbandingan) didahulukan sebelum menebak laporan makan.
  const topic = findTopic(text)
  const topicPart = (): Reply => {
    const t = totalsOf(ctx)
    if (!topic!.chart) return { text: topic!.text, speech: say(topic!.text.split('\n')[0]), kind: 'topic' }
    // mulai dari angka dia hari ini, baru penjelasan umum
    const head = topic!.id.startsWith('kalori') ? kcalLine(t.kcal) : proteinLine(ctx, t.protein, 'Protein kamu hari ini')
    const body = topic!.text
    return { text: `${head}\n${body}`, speech: say(`${head} ${body.split('\n')[0]}`), chart: { p: t.protein, k: t.kcal }, kind: 'topic' }
  }
  if (topic && STRONG_RE.test(text)) return topicPart()
  if (COMPARE_RE.test(text) && SPLIT_RE.test(` ${text} `)) {
    const sides = ` ${text} `.split(SPLIT_RE).map(x => findFoods(x, ctx).filter(h => !h.food.water)).filter(h => h.length)
    if (sides.length >= 2) return { ...answerCompare(sides.slice(0, 2), ctx), kind: 'compare' }
  }

  const parts = clauses(text)
  const perClause = parts.map(c => ({ ...c, hits: findFoods(c.text, ctx) }))
  const anyFood = perClause.some(c => c.hits.length)

  if (!anyFood) {
    const custom = customEntry(text)
    if (custom) {
      const slot = slotOf(text, ctx)
      if (hasQ && !/\bcatat\b/.test(text)) return { ...answerAsk([custom], slot, ctx), checks: [] }
      const log = toEntries([custom], slot, Date.now())
      const check = slot ? CHECK_OF[slot] : undefined
      return { ...reportPart(ctx, [{ slot, hits: [custom] }], 0, log), log, checks: check ? [check] : [] }
    }
    if (SUGGEST_RE.test(text)) return { ...answerSuggest(ctx), kind: 'suggest' }
    if (STATUS_RE.test(text)) return { ...answerStatus(ctx), kind: 'status' }
    if (topic) return topicPart()
    if (/\b(protein|kalori)\b/.test(text)) return { ...answerStatus(ctx), kind: 'status' }
    if (HELP_RE.test(text)) return plain(HELP_TEXT, 'help')
    return plain('Hmm, yang ini belum ada di pengetahuanku yang offline. 🤔 Kalau soal makanan, sebut namanya lebih jelas, misalnya nasi, ayam, telur, tempe, mie instan, atau whey. ' +
      'Biar bisa jawab pertanyaan apa pun, sambungkan Asisten AI gratis di Pengaturan ya.', 'unknown')
  }

  const group = Date.now()
  const logged: FoodEntry[] = []
  const checks = new Set<CheckId>()
  let waterAdd = 0
  const asks: Part[] = []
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
  const out: Part[] = []
  if (logged.length || waterAdd) {
    const rep = reportPart(ctx, [...bySlot.values()], waterAdd, logged)
    // kalau ada pertanyaan juga, cukup baris catatan; angka totalnya ada di jawaban pertanyaan
    out.push(asks.length ? { text: rep.text.split('\n').slice(0, 1 + [...bySlot.values()].filter(g => g.hits.length).length + (waterAdd ? 1 : 0)).join('\n'), speech: say(rep.text.split('\n')[0]) } : rep)
  }
  out.push(...asks)
  const chart = [...out].reverse().find(p => p.chart)?.chart
  return {
    text: out.map(p => p.text).join('\n\n'), speech: out.map(p => p.speech).join(' '), chart,
    log: logged.length ? logged : undefined, checks: [...checks], waterAdd: waterAdd || undefined, kind: 'food'
  }
}

export const foodName = (id: string) => FOOD_BY_ID[id]?.name ?? id
