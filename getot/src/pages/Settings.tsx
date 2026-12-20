import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, defaultSettings, patchSettings } from '../lib/db'
import { useSettings } from '../lib/hooks'
import { exportData, importData, downloadBlob, validateBackup } from '../lib/backup'
import { formatID, toISODate } from '../lib/dates'
import { WHEY, wheyGrams, wheyScoops } from '../data/whey'
import { StartTodayCard } from '../components/StartToday'
import { Card, PageHeader } from '../components/ui'
import { getAiKey, setAiKey, testAI, AiError } from '../lib/ai'

export default function SettingsPage() {
  const s = useSettings()
  const wheyUsed = useLiveQuery(async () => {
    const days = await db.days.toArray()
    return days.filter(d => d.checks.whey).length
  }, []) ?? 0
  const [msg, setMsg] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  if (!s) return null

  const used = wheyUsed * wheyGrams(s.whey)
  const left = Math.max(0, s.wheyStockStart - used)
  const perDay = wheyGrams(s.whey)
  const daysLeft = Math.floor(left / perDay)
  const emptyDate = new Date(); emptyDate.setDate(emptyDate.getDate() + daysLeft)
  const scoops = wheyScoops(s.whey)
  const backupAge = s.lastBackupAt ? Math.floor((Date.now() - new Date(s.lastBackupAt).getTime()) / 86400000) : null

  const doExport = async () => {
    const data = await exportData(db)
    downloadBlob(new Blob([JSON.stringify(data)], { type: 'application/json' }), `jidni-getot-cadangan-${toISODate(new Date())}.json`)
    await patchSettings({ lastBackupAt: new Date().toISOString() })
    setMsg('Cadangan diunduh. Simpan di Files/iCloud Drive.')
  }
  const doImport = async (f?: File) => {
    if (!f) return
    try {
      const json = JSON.parse(await f.text())
      const errs = validateBackup(json)
      if (errs.length) { setMsg(`Gagal: ${errs.join(' ')}`); return }
      if (!confirm(`Timpa semua data dengan cadangan ${new Date(json.exportedAt).toLocaleString('id-ID')}?`)) return
      await importData(db, json)
      setMsg('Data berhasil dipulihkan.')
    } catch (e) { setMsg(`Gagal membaca berkas: ${(e as Error).message}`) }
    if (fileRef.current) fileRef.current.value = ''
  }
  const reset = async () => {
    if (!confirm('Hapus SEMUA data (checklist, set, foto, pengaturan)? Tidak bisa dibatalkan.')) return
    if (prompt('Ketik HAPUS untuk konfirmasi') !== 'HAPUS') return
    await Promise.all([db.days.clear(), db.sets.clear(), db.sessions.clear(), db.measurements.clear(), db.photos.clear()])
    await db.settings.put(defaultSettings())
    setMsg('Semua data dihapus.')
  }

  const time = (k: 'wake' | 'trainStart' | 'trainEnd' | 'sleep', label: string) => (
    <label className="block"><span className="label">{label}</span>
      <input type="time" className="input mt-1" value={s[k]} onChange={e => e.target.value && void patchSettings({ [k]: e.target.value })} /></label>
  )

  return (
    <div className="space-y-4 land-cols">
      <PageHeader kicker="Jidni Getot" title="Pengaturan" />
      {msg && <Card strong><p className="text-sm" role="status">{msg}</p></Card>}

      <Card>
        <h2 className="h-display mb-1 text-xl">Intensitas latihan</h2>
        <div className="mt-2 flex gap-2" role="radiogroup" aria-label="Intensitas latihan">
          {([['intens', 'Intens'], ['standar', 'Standar (PDF)']] as const).map(([v, l]) => (
            <button key={v} role="radio" aria-checked={s.intensity === v} onClick={() => void patchSettings({ intensity: v })}
              className={`min-h-[48px] flex-1 rounded-2xl font-semibold ${s.intensity === v ? 'bg-white text-black' : 'bg-white/5 text-mute'}`}>{l}</button>
          ))}
        </div>
        <p className="mt-2 text-xs text-mute">{s.intensity === 'intens'
          ? 'Set penuh sejak minggu 1, +1 set pada gerakan compound di minggu 2-3, RIR lebih rendah, istirahat isolasi lebih pendek, dan Core Day tiap Rabu & Sabtu. Bila skor pemulihan ≤2, aplikasi menyarankan mengurangi beban hari itu.'
          : 'Sesuai program asli: minggu 1 dikurangi 1 set, RIR 3-4 → 2 → 1-2, Rabu & Sabtu istirahat aktif.'}</p>
        <p className="mt-1 text-xs text-mute">Setelah mengganti intensitas, unduh ulang kalender di Atur Reminder agar jadwalnya ikut berubah.</p>
      </Card>

      <Card>
        <h2 className="h-display mb-3 text-xl">Program & jam</h2>
        <label className="block"><span className="label">Tanggal mulai (hari 1)</span>
          <input type="date" className="input mt-1" value={s.startDate} onChange={e => e.target.value && void patchSettings({ startDate: e.target.value })} /></label>
        <p className="mt-1 text-xs text-mute">{formatID(s.startDate)}. Default: Senin terdekat.</p>
        <div className="mt-3"><StartTodayCard s={s} /></div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {time('wake', 'Bangun')}{time('sleep', 'Tidur')}{time('trainStart', 'Latihan mulai')}{time('trainEnd', 'Latihan selesai')}
        </div>
        <label className="mt-3 block"><span className="label">Ukuran gelas (ml)</span>
          <input className="input mt-1" inputMode="numeric" value={s.glassMl} onChange={e => { const n = parseInt(e.target.value); if (n >= 100 && n <= 1000) void patchSettings({ glassMl: n }) }} /></label>
        <Link to="/reminder" className="btn-red mt-4 w-full">Atur Reminder</Link>
      </Card>

      <Card>
        <h2 className="h-display mb-1 text-xl">Whey protein</h2>
        <p className="text-sm text-mute">{WHEY.product} · {WHEY.packGrams.toLocaleString('id-ID')} g · {WHEY.serveGrams} g/saji = {WHEY.perServe.kcal} kkal, {WHEY.perServe.protein} g protein, {WHEY.perServe.carb} g karbo, {WHEY.perServe.fat} g lemak, natrium {WHEY.perServe.sodiumMg} mg.</p>
        <p className="label mt-3">Porsi</p>
        <div className="mt-1 flex gap-2" role="radiogroup" aria-label="Porsi whey">
          {([1, 0.5] as const).map(v => (
            <button key={v} role="radio" aria-checked={s.whey.servings === v} onClick={() => void patchSettings({ whey: { ...s.whey, servings: v, waterMl: v === 0.5 ? 125 : WHEY.defaultWaterMl } })}
              className={`min-h-[48px] flex-1 rounded-2xl font-semibold ${s.whey.servings === v ? 'bg-white text-black' : 'bg-white/5 text-mute'}`}>{v === 1 ? '1 saji (45 g)' : '½ saji (22,5 g)'}</button>
          ))}
        </div>
        <label className="mt-3 block"><span className="label">Air: {s.whey.waterMl} ml</span>
          <input type="range" min={s.whey.servings === 0.5 ? 100 : WHEY.waterMinMl} max={WHEY.waterMaxMl} step={25} value={s.whey.waterMl} className="mt-2 w-full accent-[#E10600]"
            onChange={e => void patchSettings({ whey: { ...s.whey, waterMl: Number(e.target.value) } })} /></label>
        <label className="mt-2 block"><span className="label">Volume 1 scoop (g) — timbang dengan timbangan dapur</span>
          <input className="input mt-1" inputMode="decimal" placeholder="mis. 30" defaultValue={s.whey.scoopGrams ?? ''}
            onChange={e => { const n = parseFloat(e.target.value.replace(',', '.')); void patchSettings({ whey: { ...s.whey, scoopGrams: Number.isFinite(n) && n > 0 ? n : null } }) }} /></label>
        <p className="mt-2 text-sm">Takaran: <b>{wheyGrams(s.whey)} g</b>{scoops != null && <> ≈ <b>{scoops} scoop</b></>} + <b>{s.whey.waterMl} ml</b> air.</p>
        <p className="mt-2 text-xs text-mute">Label di foto tidak menyebut jumlah air; 250 ml hanya titik awal. Ikuti saran penyajian di kemasan asli bila ada.</p>

        <div className="mt-4 rounded-2xl bg-white/5 p-3">
          <p className="label">Stok</p>
          <p className="num mt-1 text-3xl">{Math.round(left).toLocaleString('id-ID')} g <span className="font-sans text-sm text-mute">tersisa</span></p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-red" style={{ width: `${Math.min(100, (left / s.wheyStockStart) * 100)}%` }} /></div>
          <p className="mt-2 text-xs text-mute">Terpakai {wheyUsed}× ({Math.round(used)} g). Cukup ±{daysLeft} hari lagi (habis sekitar {emptyDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}). 21 hari × 1 saji ≈ 945 g.</p>
          <label className="mt-2 block"><span className="label">Stok awal (g)</span>
            <input className="input mt-1" inputMode="numeric" defaultValue={s.wheyStockStart} onChange={e => { const n = parseInt(e.target.value); if (n > 0) void patchSettings({ wheyStockStart: n }) }} /></label>
        </div>
        <p className="mt-3 text-xs text-mute">Jangan menambah whey berlebihan: target protein total tetap 110-130 g/hari dan whey hanya pelengkap. Bila perut tidak nyaman, pakai ½ saji. Cek izin edar BPOM di cekbpom.pom.go.id.</p>
      </Card>

      <AiCard />

      <Card>
        <h2 className="h-display mb-1 text-xl">Cadangan data</h2>
        <p className="text-sm text-mute">Data tersimpan di perangkat ini (IndexedDB). Safari bisa menghapus data situs yang lama tidak dibuka, jadi <b className="text-white">ekspor cadangan setiap akhir minggu</b>.</p>
        {backupAge != null ? <p className="mt-1 text-xs text-mute">Cadangan terakhir: {backupAge === 0 ? 'hari ini' : `${backupAge} hari lalu`}{backupAge >= 7 && ' — saatnya ekspor lagi!'}</p> : <p className="mt-1 text-xs text-mute">Belum pernah ekspor.</p>}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button className="btn-red" onClick={doExport}>Ekspor JSON</button>
          <button className="btn-glass" onClick={() => fileRef.current?.click()}>Impor JSON</button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={e => void doImport(e.target.files?.[0])} aria-label="Pilih berkas cadangan" />
        <button className="btn mt-3 w-full border border-red/60 text-white" onClick={reset}>Reset semua data</button>
      </Card>

      <Card>
        <h2 className="h-display mb-1 text-xl">Atribusi & aset</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-mute">
          <li>Model 3D: manekin anatomi prosedural buatan aplikasi ini (three.js), lisensi sama dengan proyek. Tidak ada aset 3D pihak ketiga yang dipakai — lihat CREDITS.md & ASET_MANUAL.md.</li>
          <li>Font: Anton (SIL OFL 1.1) dan Inter (SIL OFL 1.1), dipasang lokal via @fontsource.</li>
          <li>Pustaka: React, three.js, @react-three/fiber & drei, Dexie, Recharts, Framer Motion (MIT/Apache-2.0).</li>
        </ul>
      </Card>
    </div>
  )
}

function AiCard() {
  const [key, setKey] = useState(getAiKey())
  const [state, setState] = useState<string>(getAiKey() ? 'Tersimpan di HP ini.' : '')
  const [busy, setBusy] = useState(false)
  async function save() {
    setAiKey(key)
    if (!key.trim()) { setState('Asisten AI dimatikan.'); return }
    setBusy(true); setState('Mengecek…')
    try { setState(`Tersambung ✓ (model ${await testAI()}). Coba tanya apa saja di Tanya Gizi.`) }
    catch (e) { setState(e instanceof AiError ? e.message : 'Gagal mengecek.') }
    finally { setBusy(false) }
  }
  return (
    <Card>
      <h2 className="h-display mb-1 text-xl">Asisten AI (opsional)</h2>
      <p className="text-sm text-mute">Tanpa ini, Tanya Gizi tetap jalan offline untuk catat makanan dan pertanyaan umum yang sudah dikenal. Dengan AI, pertanyaan <b className="text-white">apa pun</b> bisa dijawab.</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-mute">
        <li>Buka <b className="text-white">aistudio.google.com/apikey</b> di Safari, masuk dengan akun Google (sekali saja).</li>
        <li>Ketuk <b className="text-white">Create API key</b>, salin kuncinya.</li>
        <li>Tempel di bawah, lalu ketuk Simpan.</li>
      </ol>
      <label className="mt-3 block"><span className="label">API key Gemini</span>
        <input className="input mt-1" type="password" autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="AIza…" value={key} onChange={e => setKey(e.target.value)} /></label>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button className="btn-red" disabled={busy} onClick={() => void save()}>Simpan & cek</button>
        <button className="btn-glass" disabled={busy} onClick={() => { setKey(''); setAiKey(''); setState('Asisten AI dimatikan.') }}>Hapus key</button>
      </div>
      {state && <p className="mt-2 text-sm" role="status">{state}</p>}
      <p className="mt-3 text-xs text-mute">Gratis selama dalam kuota harian Google untuk akun gratis (cukup untuk tanya-tanya pribadi). Key hanya disimpan di HP ini, tidak ikut ekspor JSON. Pertanyaanmu dan ringkasan makan hari ini dikirim ke Google untuk dijawab. Butuh internet; tanpa internet otomatis pakai jawaban offline.</p>
    </Card>
  )
}
