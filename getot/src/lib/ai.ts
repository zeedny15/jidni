// Asisten AI opsional untuk Tanya Gizi: Google Gemini (ada kuota gratis) dengan API key milik pengguna sendiri.
// Kunci disimpan hanya di HP ini (localStorage), tidak ikut ekspor JSON, tidak ada di repo, dan dikirim
// langsung dari HP ke Google, tanpa server perantara.
import { MEALS } from '../data/menu'
import { sessionForDay, TARGETS } from '../data/program'
import type { AskCtx } from './assistant'
import { nutritionTotals } from './checklist'
import type { ChatMsg } from './types'

const KEY = 'getot.aiKey'
const MODEL = 'getot.aiModel'
const BASE = 'https://generativelanguage.googleapis.com/v1beta'

export const getAiKey = () => { try { return localStorage.getItem(KEY) ?? '' } catch { return '' } }
export const setAiKey = (k: string) => {
  try {
    if (k.trim()) localStorage.setItem(KEY, k.trim()); else localStorage.removeItem(KEY)
    localStorage.removeItem(MODEL)
  } catch { /* penyimpanan penuh / diblokir */ }
}
export const aiReady = () => !!getAiKey() && (typeof navigator === 'undefined' || navigator.onLine !== false)

export class AiError extends Error {
  constructor(message: string, public code: 'key' | 'quota' | 'network' | 'blocked' | 'other') { super(message) }
}

async function call(path: string, init?: RequestInit) {
  let res: Response
  try {
    res = await fetch(`${BASE}/${path}`, { ...init, headers: { 'content-type': 'application/json', 'x-goog-api-key': getAiKey(), ...(init?.headers ?? {}) } })
  } catch {
    throw new AiError('Nggak ada koneksi internet, jadi aku jawab pakai pengetahuan offline dulu ya.', 'network')
  }
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg: string = body?.error?.message ?? ''
    if (res.status === 400 && /api key/i.test(msg) || res.status === 401 || res.status === 403) throw new AiError('API key Gemini-nya ditolak. Cek lagi di Pengaturan → Asisten AI.', 'key')
    if (res.status === 429) throw new AiError('Kuota gratis Gemini lagi habis. Coba lagi beberapa menit lagi, atau besok.', 'quota')
    throw new AiError(`Asisten AI lagi error (${res.status}).`, 'other')
  }
  return body
}

/** Pilih model "flash" terbaru yang tersedia untuk key ini (nama model Google sering berganti). */
async function model(): Promise<string> {
  const cached = localStorage.getItem(MODEL)
  if (cached) return cached
  const body = await call('models?pageSize=200')
  const names: string[] = (body.models ?? [])
    .filter((m: { name: string; supportedGenerationMethods?: string[] }) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m: { name: string }) => m.name)
    .filter((n: string) => /flash/.test(n) && !/(image|tts|audio|live|embedding|thinking|exp|preview|8b)/.test(n))
  const ver = (n: string) => Number(n.match(/(\d+(?:\.\d+)?)/)?.[1] ?? 0)
  names.sort((a, b) => ver(b) - ver(a) || Number(/lite/.test(a)) - Number(/lite/.test(b)) || a.length - b.length)
  const pick = names[0] ?? 'models/gemini-2.5-flash'
  localStorage.setItem(MODEL, pick)
  return pick
}

function facts(ctx: AskCtx) {
  const log = ctx.log
  const ses = sessionForDay(ctx.day)
  const t = nutritionTotals(ctx.day, log?.checks ?? {}, ctx.settings.whey, log?.foods ?? [])
  const eaten = (log?.foods ?? []).map(f => `${f.label} (${Math.round(f.kcal)} kkal, ${Math.round(f.protein)} g protein)`).join('; ') || 'belum ada laporan'
  const checks = (log?.checks ?? {}) as Record<string, boolean | undefined>
  const checked = Object.values(MEALS).filter(m => checks[m.id]).map(m => m.label).join(', ') || 'belum ada'
  const hh = ctx.now.toTimeString().slice(0, 5)
  return [
    `Pengguna: laki-laki 19 tahun, 56 kg, 169 cm, pemula, latihan beban di rumah dengan dumbbell, program 21 hari lean muscular (surplus kalori kecil untuk menambah otot).`,
    `Hari ini hari ke-${ctx.day} dari 21, sesi: ${ses.name}${ses.training ? `, latihan jam ${ctx.settings.trainStart}-${ctx.settings.trainEnd}` : ' (bukan hari latihan beban)'}. Jam sekarang ${hh}.`,
    `Target harian: ${TARGETS.kcalMin}-${TARGETS.kcalMax} kkal, protein ${TARGETS.proteinMin}-${TARGETS.proteinMax} g, lemak ${TARGETS.fatMin}-${TARGETS.fatMax} g, karbohidrat ${TARGETS.carbMin}-${TARGETS.carbMax} g, air ${TARGETS.waterMinL}-${TARGETS.waterMaxL} L, tidur ${TARGETS.sleepMin}-${TARGETS.sleepMax} jam, berat naik ${TARGETS.weightGainPerWeekMin}-${TARGETS.weightGainPerWeekMax} kg/minggu.`,
    `Sejauh ini hari ini: ${Math.round(t.kcal)} kkal, ${Math.round(t.protein)} g protein. Menu yang sudah dicentang: ${checked}. Makanan yang dilaporkan: ${eaten}. Air: ${log?.water ?? 0} gelas.`,
    `Suplemen yang dia punya: whey VECTORLABS (1 saji 45 g = 170 kkal, 25 g protein) dan L-Men Protein 2GO kotak 200 ml (14 g protein).`
  ].join('\n')
}

const SYSTEM = `Kamu "Coach Getot", teman sekaligus pelatih gizi dan latihan di aplikasi Jidni Getot.
Gaya bicara: bahasa Indonesia santai dan ceria seperti teman dekat (pakai "aku" dan "kamu"), hangat, semangat, tidak kaku, tidak seperti robot. Boleh 1-2 emoji, jangan berlebihan.
Aturan jawaban:
1. Kalimat pertama langsung menjawab: "Boleh!", "Jangan dulu.", "Mending X!", atau inti jawabannya. Baru setelah itu penjelasan.
2. Singkat dan jelas: maksimal sekitar 120 kata, pakai poin pendek bila perlu. Tanpa judul, tanpa tabel, tanpa markdown tebal.
3. Kalau menyangkut protein atau kalori, sebut angka hari ini dan sisa kekurangannya terhadap target (pakai data di bawah).
4. Kalau ada yang berlebih atau kurang, jelaskan risikonya dengan jujur tapi tidak menakut-nakuti.
5. Kamu boleh menjawab pertanyaan apa pun (gizi, latihan, tidur, kesehatan umum, motivasi, bahkan di luar topik), tetap dengan gaya yang sama.
6. Jangan mengarang fakta. Kalau tidak yakin, bilang. Untuk gejala serius (nyeri dada, sesak, pingsan, cedera parah, gangguan makan) sarankan ke dokter.
7. Jangan menjanjikan hasil ekstrem, dan jangan sarankan obat, steroid, atau diet ekstrem.`

/** Kirim pertanyaan ke Gemini. history = percakapan hari ini (terbaru di akhir). */
export async function askAI(question: string, ctx: AskCtx, history: ChatMsg[] = []): Promise<string> {
  const m = await model()
  const contents = [
    ...history.slice(-8).map(h => ({ role: h.role === 'me' ? 'user' : 'model', parts: [{ text: h.text }] })),
    { role: 'user', parts: [{ text: question }] }
  ]
  // Gemini mewajibkan giliran pertama dari user
  while (contents.length && contents[0].role !== 'user') contents.shift()
  const body = await call(`${m}:generateContent`, {
    method: 'POST',
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: `${SYSTEM}\n\nData terbaru pengguna:\n${facts(ctx)}` }] },
      contents,
      generationConfig: { temperature: 0.8, maxOutputTokens: 1024 }
    })
  })
  const cand = body?.candidates?.[0]
  const text: string = (cand?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('').trim()
  if (!text) {
    if (body?.promptFeedback?.blockReason || cand?.finishReason === 'SAFETY') throw new AiError('Pertanyaan ini nggak bisa dijawab asisten AI.', 'blocked')
    throw new AiError('Asisten AI nggak kasih jawaban, coba tanya lagi ya.', 'other')
  }
  return text.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+\s*/gm, '').replace(/^\s*[*-]\s+/gm, '• ')
}

/** Uji key dari Pengaturan: kembalikan nama model yang dipakai. */
export async function testAI(): Promise<string> {
  localStorage.removeItem(MODEL)
  return (await model()).replace('models/', '')
}
