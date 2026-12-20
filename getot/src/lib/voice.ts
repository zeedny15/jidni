// Suara untuk Tanya Gizi: pengenal suara (Web Speech API) dan pembaca jawaban (speechSynthesis).
// Keduanya bawaan browser, gratis, tanpa server kami. Di iPhone, pengenal suara memakai layanan Apple (butuh internet).

/* eslint-disable @typescript-eslint/no-explicit-any */
type Rec = {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number
  onresult: ((e: any) => void) | null; onerror: ((e: any) => void) | null; onend: (() => void) | null
  start(): void; stop(): void; abort(): void
}

const Ctor = (): (new () => Rec) | undefined =>
  typeof window === 'undefined' ? undefined : (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition

export const srSupported = () => !!Ctor()
export const ttsSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window

const ERR: Record<string, string> = {
  'not-allowed': 'Izin mikrofon ditolak. Buka Pengaturan iPhone, pilih Safari (atau Jidni Getot), lalu izinkan Mikrofon dan Pengenalan Ucapan.',
  'service-not-allowed': 'Pengenal suara tidak tersedia di mode ini. Ketik saja, atau ketuk ikon mikrofon di keyboard iPhone untuk dikte.',
  'no-speech': 'Suaramu tidak terdengar. Coba lagi lebih dekat ke HP.',
  'audio-capture': 'Mikrofon tidak bisa dipakai. Tutup aplikasi lain yang memakai mikrofon.',
  network: 'Pengenal suara butuh internet. Sambungkan internet atau ketik saja.',
  aborted: ''
}

export interface ListenHandlers {
  onPartial: (text: string) => void
  onFinal: (text: string) => void
  onEnd: () => void
  onError: (message: string) => void
}

/** Mulai mendengarkan satu kalimat. Mengembalikan fungsi untuk berhenti. */
export function listen(h: ListenHandlers): () => void {
  const C = Ctor()
  if (!C) { h.onError(ERR['service-not-allowed']); h.onEnd(); return () => {} }
  const r = new C()
  r.lang = 'id-ID'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1
  let final = '', last = '', ended = false
  r.onresult = (e: any) => {
    let interim = ''
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i]
      if (res.isFinal) final += res[0].transcript + ' '
      else interim += res[0].transcript
    }
    last = (final + interim).trim()
    h.onPartial(last)
  }
  r.onerror = (e: any) => { const m = ERR[e?.error] ?? `Pengenal suara gagal (${e?.error ?? 'tidak diketahui'}).`; if (m) h.onError(m) }
  r.onend = () => {
    if (ended) return; ended = true
    h.onEnd()
    const text = (final.trim() || last).trim()
    if (text) h.onFinal(text)
  }
  try { r.start() } catch { h.onError(ERR['service-not-allowed']); h.onEnd() }
  return () => { try { r.stop() } catch { /* sudah berhenti */ } }
}

/** Ubah teks jawaban supaya enak dibacakan. */
export const spoken = (t: string) => t
  .replace(/±/g, 'sekitar ')
  .replace(/(\d)\s*kkal\b/g, '$1 kilokalori')
  .replace(/(\d)\s*g\b/g, '$1 gram')
  .replace(/(\d)\s*ml\b/g, '$1 mililiter')
  .replace(/L-Men/g, 'El Men')
  .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
  .replace(/[;:]/g, ',')
  .replace(/[()]/g, ', ')

let voice: SpeechSynthesisVoice | undefined
const NATURAL = /enhanced|premium|ditingkatkan|natural|neural|siri/i
const pickVoice = () => {
  if (!ttsSupported()) return
  const id = speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().replace('_', '-').startsWith('id'))
  voice = id.find(v => NATURAL.test(v.name)) ?? id.find(v => /damayanti/i.test(v.name)) ?? id[0]
}
if (ttsSupported()) { pickVoice(); speechSynthesis.addEventListener?.('voiceschanged', pickVoice) }

export const hasIndonesianVoice = () => { pickVoice(); return !!voice }
export const hasNaturalVoice = () => { pickVoice(); return !!voice && NATURAL.test(voice.name) }

/**
 * Bacakan jawaban dengan intonasi hidup: dipecah per kalimat, nada naik di kalimat seru/tanya
 * dan sedikit berganti antarkalimat supaya tidak datar.
 */
export function speak(text: string) {
  if (!ttsSupported() || !text) return
  if (!voice) pickVoice()
  const sentences = spoken(text).match(/[^.!?]+[.!?]*/g)?.map(x => x.trim()).filter(Boolean) ?? [spoken(text)]
  speechSynthesis.cancel()
  sentences.forEach((t, i) => {
    const u = new SpeechSynthesisUtterance(t)
    u.lang = 'id-ID'; if (voice) u.voice = voice
    const end = t.slice(-1)
    u.pitch = end === '!' ? 1.28 : end === '?' ? 1.2 : i % 2 ? 1.08 : 1.16
    u.rate = end === '!' ? 1.1 : 1.04
    speechSynthesis.speak(u)
  })
}

export const stopSpeaking = () => { if (ttsSupported()) speechSynthesis.cancel() }

/** iOS hanya mengizinkan suara setelah ketukan: ucapkan "kosong" saat tombol pertama kali ditekan. */
export function unlockSpeech() {
  if (!ttsSupported()) return
  const u = new SpeechSynthesisUtterance(' ')
  u.volume = 0
  speechSynthesis.speak(u)
}
