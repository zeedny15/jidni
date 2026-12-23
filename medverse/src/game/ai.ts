import type Anthropic from '@anthropic-ai/sdk'
import type { Case } from '../data/cases'
import { block, type BlockId } from '../data/blocks'
import { useGame } from './store'
/** Optional live service. Nothing here runs unless the player switches it on and supplies their own key. */
export const AI_MODELS = [['claude-opus-5-6', 'Claude Opus 5.6'], ['claude-sonnet-5-6', 'Claude Sonnet 5.6'], ['claude-haiku-5-5', 'Claude Haiku 5.5']] as const
export const aiOn = () => { const s = useGame.getState().set; return s.ai && s.aiKey.trim().length > 20 }
export type Turn = { who: 'me' | 'them'; t: string }
export const patientBrief = (c: Case) => `Kamu memerankan pasien simulasi di game edukasi kedokteran. Kamu adalah ${c.who}. Keluhan utama: ${c.cc}.
Fakta riwayatmu (jangan menambah gejala baru yang mengubah diagnosis):
${c.ask.map((a) => `- Bila ditanya "${a.q}": ${a.a}`).join('\n')}
Aturan: jawab dalam bahasa Indonesia sehari-hari sebagai pasien, 1 sampai 3 kalimat, tanpa istilah medis. Ungkapkan hanya yang ditanyakan. Jangan menyebut diagnosis, hasil pemeriksaan, atau bahwa kamu AI. Kalau tidak tahu, katakan tidak tahu. Kalau pertanyaan di luar kesehatanmu, tanggapi singkat lalu kembali ke keluhan. Tulis hanya ucapan pasien.`
export const profBrief = (b: BlockId, name: string) => { const B = block(b); return `Kamu ${name}, dosen blok ${B.name} di game edukasi kedokteran MEDVERSE. Jawab pertanyaan mahasiswa dalam bahasa Indonesia dengan istilah medis baku, paling banyak 5 kalimat, akurat dan sesuai buku ajar (${B.refs.join('; ')}). Batasi jawaban pada blok ${B.name}: ${B.topics.map((t) => t.t).join(', ')}. Bila di luar blok itu, katakan dengan sopan dan arahkan kembali. Jangan memberi saran medis pribadi, arahkan ke dokter. Tulis hanya jawabannya, tanpa format markdown.` }
export async function ask(system: string, hist: Turn[], onText: (t: string) => void): Promise<string> {
  const { aiKey, aiModel } = useGame.getState().set, { default: SDK } = await import('@anthropic-ai/sdk'), client: Anthropic = new SDK({ apiKey: aiKey.trim(), dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 60_000 })
  const messages: Anthropic.Beta.BetaMessageParam[] = hist.map((h) => ({ role: h.who === 'me' ? 'user' : 'assistant', content: h.t })), haiku = aiModel.includes('haiku')
  try {
    const st = client.beta.messages.stream({ model: aiModel, max_tokens: 4000, system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }], output_config: { effort: 'low' }, messages, ...(haiku ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }) }); let out = ''; st.on('text', (d) => { out += d; onText(out) }); const m = await st.finalMessage()
    if (m.stop_reason === 'refusal') throw new Error('Layanan AI menolak menjawab pertanyaan ini. Coba kalimat lain.'); return m.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('').trim() || out
  } catch (e) {
    if (e instanceof SDK.AuthenticationError) throw new Error('Kunci API ditolak. Periksa kembali di Settings.'); if (e instanceof SDK.PermissionDeniedError) throw new Error('Kunci API ini tidak punya akses ke model tersebut.'); if (e instanceof SDK.NotFoundError) throw new Error('Model tidak ditemukan untuk kunci ini. Pilih model lain di Settings.'); if (e instanceof SDK.RateLimitError) throw new Error('Terlalu banyak permintaan. Tunggu sebentar, lalu coba lagi.'); if (e instanceof SDK.APIConnectionError) throw new Error('Tidak bisa terhubung ke layanan AI. Periksa koneksi internet.'); if (e instanceof SDK.APIError) throw new Error(`Layanan AI bermasalah (kode ${e.status ?? '?'}). Coba lagi nanti.`); throw e
  }
}
