import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, patchDay, patchSettings } from '../lib/db'
import { useSettings, useToday } from '../lib/hooks'
import { answer, HELP_TEXT, type Reply } from '../lib/assistant'
import { AiError, aiReady, askAI, getAiKey } from '../lib/ai'
import { nutritionTotals } from '../lib/checklist'
import { TARGETS } from '../data/program'
import { hasNaturalVoice, listen, speak, srSupported, stopSpeaking, ttsSupported, unlockSpeech } from '../lib/voice'
import type { ChatMsg, DayLog, Settings } from '../lib/types'
import NutriBars from '../components/NutriBars'

const EXAMPLES = [
  'Pagi aku udah makan nasi, ayam 15 suap, dan 2 telur',
  'Siang boleh makan mie instan plus telur?',
  'Habis latihan boleh minum whey sama L-Men?'
]
const QUICK = [
  { label: 'Sisa target', text: 'Sisa protein dan kalori hari ini berapa?' },
  { label: 'Saran makan', text: 'Saran makan apa sekarang?' },
  { label: 'Hapus terakhir', text: 'Hapus yang terakhir' },
  { label: 'Bantuan', text: 'Bantuan' }
]

export default function Ask() {
  const s = useSettings()
  const today = useToday(s)
  const log = useLiveQuery(() => db.days.get(today.day), [today.day])
  if (!s || !today.date) return <p className="safe-top p-6 text-mute">Memuat…</p>
  return <AskView s={s} day={today.day} date={today.date} log={log} />
}

function AskView({ s, day, date, log }: { s: Settings; day: number; date: string; log?: DayLog }) {
  const [text, setText] = useState('')
  const [listening, setListening] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState('')
  const stopRef = useRef<(() => void) | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const voiceOn = s.voiceReply !== false && ttsSupported()
  const chat: ChatMsg[] = log?.chat ?? []
  const nut = nutritionTotals(day, log?.checks ?? {}, s.whey, log?.foods)

  useEffect(() => {
    // jawaban baru: gulir ke awal gelembungnya, supaya kalimat pertama (Boleh / Jangan) langsung terbaca
    const all = document.querySelectorAll<HTMLElement>('[data-msg]'); const last = all[all.length - 1]
    if (!pending && last?.dataset.msg === 'ai') last.scrollIntoView({ behavior: 'smooth', block: 'start' })
    else endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [chat.length, pending, chat[chat.length - 1]?.ts])
  useEffect(() => () => { stopRef.current?.(); stopSpeaking() }, [])

  async function send(raw: string) {
    const msg = raw.trim()
    if (!msg || busy) return
    setBusy(true); setErr(''); setText(''); setPending(msg)
    try {
      const cur = await db.days.get(day)
      const ctx = { day, log: cur, settings: s, now: new Date() }
      const r: Reply = answer(msg, ctx)
      let viaAi = false
      // Pertanyaan umum diserahkan ke asisten AI kalau tersambung; urusan catat makanan tetap di HP.
      if ((r.kind === 'topic' || r.kind === 'unknown') && aiReady()) {
        try {
          const t = await askAI(msg, ctx, cur?.chat ?? [])
          r.text = t; r.speech = t.split('\n').slice(0, 3).join(' '); viaAi = true
          if (!r.chart && /protein|kalori|kkal|makan|gizi/i.test(msg + t)) {
            const tot = nutritionTotals(day, cur?.checks ?? {}, s.whey, cur?.foods ?? [])
            r.chart = { p: tot.protein, k: tot.kcal }
          }
        } catch (e) {
          const note = e instanceof AiError ? e.message : 'Asisten AI lagi nggak bisa dihubungi.'
          r.text = `${r.text}\n\n(${note})`
        }
      }
      const ts = Date.now()
      await patchDay(day, date, d => {
        let foods = d.foods ?? []
        if (r.undoGroup !== undefined) foods = foods.filter(f => f.group !== r.undoGroup)
        if (r.log) foods = [...foods, ...r.log]
        const checks = { ...d.checks }
        r.checks?.forEach(c => { checks[c] = true })
        const water = Math.min(20, (d.water ?? 0) + (r.waterAdd ?? 0))
        const chat: ChatMsg[] = [...(d.chat ?? []), { role: 'me' as const, text: msg, ts },
          { role: 'ai' as const, text: r.text, speech: r.speech, chart: r.chart, ai: viaAi || undefined, ts: ts + 1 }].slice(-80)
        return { foods, checks, water, chat }
      })
      if (voiceOn) speak(r.speech)
    } finally { setBusy(false); setPending('') }
  }

  function toggleMic() {
    unlockSpeech()
    stopSpeaking()
    if (listening) { stopRef.current?.(); return }
    if (!srSupported()) {
      setErr('Pengenal suara tidak tersedia di sini. Ketuk kolom ketik, lalu ketuk ikon mikrofon di keyboard iPhone untuk dikte.')
      inputRef.current?.focus()
      return
    }
    setErr(''); setText(''); setListening(true)
    stopRef.current = listen({
      onPartial: t => setText(t),
      onFinal: t => { void send(t) },
      onEnd: () => { setListening(false); stopRef.current = null },
      onError: m => setErr(m)
    })
  }

  const clearChat = () => { if (confirm('Hapus percakapan hari ini? Catatan makanan tetap tersimpan.')) void patchDay(day, date, { chat: [] }) }
  const pct = (v: number, max: number) => `${Math.min(100, Math.round((v / max) * 100))}%`

  return (
    <div className="pb-[290px] land:pb-[170px]">
      {/* penutup status bar iPhone, supaya chat tidak terlihat di belakang jam & Dynamic Island */}
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-30 h-[calc(env(safe-area-inset-top)+14px)]" style={{ background: 'linear-gradient(to bottom, #0A0A0A 75%, rgba(10,10,10,0))' }} />
      <header className="safe-top mb-3 px-1">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="label uppercase tracking-[.18em]">Hari ke-{day} · asisten makanan</p>
            <h1 className="h-display text-[34px]">Tanya Gizi</h1>
          </div>
          <div className="flex gap-2">
            {ttsSupported() && (
              <button className={`btn-glass !h-11 !px-3 text-xs ${voiceOn ? '!border-red/60' : ''}`} aria-pressed={voiceOn}
                onClick={() => { if (voiceOn) stopSpeaking(); void patchSettings({ voiceReply: !voiceOn }) }}>
                {voiceOn ? '🔊 Suara nyala' : '🔇 Suara mati'}
              </button>
            )}
            {chat.length > 0 && <button className="btn-glass !h-11 !px-3 text-xs" onClick={clearChat} aria-label="Hapus percakapan">Bersihkan</button>}
          </div>
        </div>
        <div className="glass mt-3 grid grid-cols-2 gap-3 p-3">
          {[
            { k: 'Kalori', v: nut.kcal, min: TARGETS.kcalMin, max: TARGETS.kcalMax, u: 'kkal' },
            { k: 'Protein', v: nut.protein, min: TARGETS.proteinMin, max: TARGETS.proteinMax, u: 'g' }
          ].map(x => (
            <div key={x.k}>
              <p className="text-xs text-mute">{x.k} hari ini</p>
              <p className="num text-[22px] leading-tight">{Math.round(x.v).toLocaleString('id-ID')}<span className="text-xs text-mute"> / {x.min.toLocaleString('id-ID')}-{x.max.toLocaleString('id-ID')} {x.u}</span></p>
              <div className="mt-1 h-1.5 rounded-full bg-white/10"><div className="h-1.5 rounded-full bg-red shadow-[0_0_8px_rgba(225,6,0,.6)]" style={{ width: pct(x.v, x.max) }} /></div>
            </div>
          ))}
        </div>
      </header>

      <section aria-label="Percakapan" aria-live="polite" className="space-y-3 px-1">
        {chat.length === 0 && (
          <div className="glass p-4 text-sm leading-relaxed">
            <p className="mb-2 font-semibold">Lapor makananmu atau tanya boleh/tidak. Tekan tombol mikrofon merah lalu bicara.</p>
            <p className="text-mute">{HELP_TEXT} Bisa juga tanya hal umum: risiko kelebihan protein, kenapa kalori lewat target, mending A atau B, tidur, pegal, suplemen.</p>
            <p className="mt-2 text-xs text-mute">{getAiKey()
              ? 'Asisten AI (Gemini) tersambung: pertanyaan apa pun di luar catat makanan dijawab AI.'
              : 'Pertanyaan umum dijawab dari pengetahuan offline. Biar bisa jawab apa saja, sambungkan Asisten AI gratis di Pengaturan.'}</p>
            {voiceOn && !hasNaturalVoice() && (
              <p className="mt-2 text-xs text-mute">Biar suaranya lebih natural: buka Pengaturan iPhone → Aksesibilitas → Konten Lisan → Suara → Indonesia, lalu unduh suara versi Ditingkatkan (Enhanced).</p>
            )}
            <div className="mt-3 flex flex-col gap-2">
              {EXAMPLES.map(e => <button key={e} className="btn-glass !h-auto !justify-start !py-2.5 !px-4 text-left text-[13px]" onClick={() => void send(e)}>“{e}”</button>)}
            </div>
          </div>
        )}
        {chat.map((m, i) => (
          <div key={m.ts + '-' + i} data-msg={m.role} className={`flex scroll-mt-[calc(env(safe-area-inset-top)+20px)] ${m.role === 'me' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[86%] px-4 py-3 text-[14.5px] leading-relaxed ${m.role === 'me' ? 'rounded-[22px] rounded-br-md border border-red/60 bg-red/15' : 'glass rounded-[22px] rounded-bl-md'}`}>
              {m.role === 'ai' ? <AiBody m={m} /> : <p className="whitespace-pre-wrap">{m.text}</p>}
              {m.role === 'ai' && (ttsSupported() || m.ai) && (
                <div className="mt-2 flex items-center gap-3 text-xs text-mute">
                  {ttsSupported() && <button className="min-h-[32px] underline-offset-2 hover:underline" onClick={() => { unlockSpeech(); speak(m.speech ?? m.text) }}>🔊 Putar suara</button>}
                  {m.ai && <span className="rounded-full border border-white/15 px-2 py-0.5 text-[10px] tracking-wide">AI · Gemini</span>}
                </div>
              )}
            </div>
          </div>
        ))}
        {pending && (
          <>
            <div className="flex justify-end"><div className="max-w-[86%] rounded-[22px] rounded-br-md border border-red/60 bg-red/15 px-4 py-3 text-[14.5px]">{pending}</div></div>
            <div className="flex justify-start"><div className="glass rounded-[22px] rounded-bl-md px-4 py-3 text-mute" aria-label="Sedang menjawab">• • •</div></div>
          </>
        )}
        <div ref={endRef} />
      </section>

      <div className="fixed inset-x-0 bottom-0 z-30 flex justify-center bg-[#0A0A0A] px-3 pt-2 pb-[calc(env(safe-area-inset-bottom)+88px)] land:pb-[calc(env(safe-area-inset-bottom)+10px)] land:pl-[calc(env(safe-area-inset-left)+108px)]">
        {/* garis pudar di atas dock; dock sendiri gelap penuh sampai bawah layar (termasuk di belakang menu) */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-8 h-8" style={{ background: 'linear-gradient(to top, #0A0A0A, rgba(10,10,10,0))' }} />
        <div className="glass-strong w-full max-w-[520px] rounded-[26px] p-2 land:max-w-[1060px]">
          {err && <p role="alert" className="px-2 pb-2 text-xs text-white">{err}</p>}
          <div className="no-scrollbar mb-2 flex gap-2 overflow-x-auto px-1">
            {QUICK.map(q => <button key={q.label} className="chip shrink-0 !py-2" onClick={() => void send(q.text)}>{q.label}</button>)}
          </div>
          <form className="flex items-center gap-2" onSubmit={e => { e.preventDefault(); void send(text) }}>
            <button type="button" onClick={toggleMic} aria-pressed={listening} aria-label={listening ? 'Berhenti mendengarkan' : 'Bicara'}
              className={`grid h-14 w-14 shrink-0 place-items-center rounded-full bg-red text-white shadow-[0_0_18px_rgba(225,6,0,.55)] transition ${listening ? 'animate-pulse ring-4 ring-red/40' : ''}`}>
              {listening
                ? <svg width="22" height="22" viewBox="0 0 24 24" fill="#fff" aria-hidden><rect x="6" y="6" width="12" height="12" rx="2" /></svg>
                : <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0014 0M12 18v3" /></svg>}
            </button>
            <label className="sr-only" htmlFor="ask-input">Ketik pertanyaan atau laporan makanan</label>
            <input id="ask-input" ref={inputRef} value={text} onChange={e => setText(e.target.value)} enterKeyHint="send" autoComplete="off"
              placeholder={listening ? 'Mendengarkan…' : 'Ketik atau tekan mikrofon…'}
              className="h-12 min-w-0 flex-1 rounded-full border border-white/15 bg-white/5 px-4 text-[15px] text-white placeholder:text-mute focus:border-red/70 focus:outline-none" />
            <button type="submit" disabled={!text.trim() || busy} className="btn-glass !h-12 !w-12 !p-0 disabled:opacity-40" aria-label="Kirim">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

/** Isi gelembung asisten: jawaban (tebal) → grafik → penjelasan, dengan risiko di kotak tersendiri. */
function AiBody({ m }: { m: ChatMsg }) {
  const lines = m.text.split('\n').map(l => l.trim()).filter(Boolean)
  const [head, ...rest] = lines
  // grafik sudah menunjukkan angka kalori, jadi baris kalori tidak diulang
  const body = m.chart ? rest.filter(l => !/^Kalori [\d.,]+ kkal/.test(l)) : rest
  const blocks: Array<{ t: 'p' | 'li' | 'risk' | 'note' | 'rest'; text: string }> = body.map(l =>
    /^Risiko\b/.test(l) ? { t: 'risk', text: l }
      : /^[•\-] /.test(l) ? { t: 'li', text: l.replace(/^[•\-] /, '') }
        : /^Sisa menu hari ini:/.test(l) ? { t: 'rest', text: l.replace(/^Sisa menu hari ini:\s*/, '') }
          : /^\(.*\)$/.test(l) ? { t: 'note', text: l.slice(1, -1) }
            : { t: 'p', text: l })
  return (
    <div>
      <p className="text-[15.5px] font-semibold leading-snug">{head}</p>
      {m.chart && <NutriBars c={m.chart} />}
      {blocks.length > 0 && (
        <div className="mt-2.5 space-y-2">
          {blocks.map((b, i) => {
            if (b.t === 'risk') {
              const [k, ...v] = b.text.split(':')
              return (
                <div key={i} className="rounded-xl border-l-[3px] border-red bg-red/[.08] px-3 py-2 text-[13.5px] leading-relaxed">
                  <p className="text-[11px] font-semibold uppercase tracking-[.12em] text-white">⚠ {k}</p>
                  <p className="mt-0.5 text-white/90">{(t => t.charAt(0).toUpperCase() + t.slice(1))(v.join(':').trim())}</p>
                </div>
              )
            }
            if (b.t === 'li') return <p key={i} className="relative pl-4 text-[14px] leading-relaxed before:absolute before:left-0 before:top-[.62em] before:h-1.5 before:w-1.5 before:rounded-full before:bg-red">{b.text}</p>
            if (b.t === 'rest') return (
              <div key={i} className="rounded-xl border border-white/10 px-3 py-2 text-[12.5px] leading-relaxed text-mute">
                <p className="text-[11px] font-semibold uppercase tracking-[.12em] text-white/80">Sisa menu hari ini</p>
                <p className="mt-0.5">{b.text}</p>
              </div>
            )
            if (b.t === 'note') return <p key={i} className="text-[12.5px] italic text-mute">{b.text}</p>
            return <p key={i} className="text-[14px] leading-relaxed">{b.text}</p>
          })}
        </div>
      )}
    </div>
  )
}
