import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { db, patchSettings } from '../lib/db'
import { dayProgress } from '../lib/checklist'
import { StartTodayCard } from '../components/StartToday'
import { useSettings } from '../lib/hooks'
import { buildICS, buildReminders } from '../lib/ics'
import { downloadBlob } from '../lib/backup'
import { askNotif, isStandalone, notifPermission, notify, wakeLockSupported } from '../lib/device'
import { formatID, programDay } from '../lib/dates'
import { Card } from '../components/ui'

function Status({ on, label, detail }: { on: boolean; label: string; detail: string }) {
  return (
    <li className="flex items-start gap-3 py-2">
      <span className={`mt-1 h-3 w-3 shrink-0 rounded-full ${on ? 'bg-red shadow-[0_0_10px_rgba(225,6,0,.7)]' : 'border border-white/40'}`} aria-hidden />
      <div className="flex-1"><p className="font-semibold">{label} <span className={on ? 'chip-red ml-1' : 'chip ml-1'}>{on ? 'aktif' : 'belum'}</span></p><p className="text-xs text-mute">{detail}</p></div>
    </li>
  )
}

export default function Reminders() {
  const s = useSettings()
  const nav = useNavigate()
  const [perm, setPerm] = useState(notifPermission())
  const [msg, setMsg] = useState<string | null>(null)
  const logs = useLiveQuery(() => db.days.toArray(), []) ?? []
  if (!s) return null
  const standalone = isStandalone()
  // reminder dimulai dari hari ini; bila checklist hari ini sudah selesai (≥80%), mulai besok
  const todayN = programDay(s.startDate)
  const todayDone = todayN >= 1 && dayProgress(todayN, logs.find(l => l.day === todayN), s).pct >= 0.8
  const fromDay = Math.max(1, todayDone ? todayN + 1 : todayN)
  const count = buildReminders(s).filter(r => r.day >= fromDay).length

  const downloadICS = () => {
    downloadBlob(new Blob([buildICS(s, { fromDay, now: new Date() })], { type: 'text/calendar;charset=utf-8' }), 'jidni-getot-21-hari.ics')
    void patchSettings({ icsGeneratedAt: new Date().toISOString() })
  }
  const start = async () => {
    await patchSettings({ programStarted: true, programStartedAt: new Date().toISOString() })
    const p = await askNotif()
    setPerm(p === 'unsupported' ? 'unsupported' : p)
    if (p === 'granted') await patchSettings({ notificationsAllowed: true })
    downloadICS()
    setMsg('Program dimulai! Buka berkas .ics yang terunduh lalu pilih "Tambah Semua" ke kalender "Jidni Getot".')
  }

  return (
    <div className="safe-top space-y-4 land-cols">
      <header className="flex items-center gap-3">
        <button className="btn-glass !h-12 !w-12 !p-0 text-xl" onClick={() => nav(-1)} aria-label="Kembali">‹</button>
        <h1 className="h-display text-[30px]">Atur Reminder</h1>
      </header>

      {!s.programStarted ? (
        <Card strong className="text-center">
          <p className="label">Aba-aba seluruh program</p>
          <p className="mt-1 text-sm">Hari 1: {formatID(s.startDate)} · {count} pengingat mulai Hari {fromDay}. Jam bisa diubah di Pengaturan.</p>
          <button className="btn-red mt-4 h-16 w-full text-2xl h-display tracking-wider" onClick={start}>MULAI PROGRAM</button>
          <p className="mt-2 text-xs text-mute">Izin notifikasi baru diminta setelah tombol ini ditekan.</p>
        </Card>
      ) : (
        <Card strong>
          <p className="font-semibold">Program sudah dimulai{s.programStartedAt && ` (${new Date(s.programStartedAt).toLocaleDateString('id-ID')})`}.</p>
          <p className="text-sm text-mute">Kalender berikutnya berisi {count} pengingat mulai <b className="text-white">Hari {fromDay}</b>{todayDone && ' (hari ini sudah selesai)'}. Bila jam atau tanggal mulai berubah, hapus kalender lama lalu unduh ulang.</p>
        </Card>
      )}
      <StartTodayCard s={s} />
      {msg && <Card><p className="text-sm" role="status">{msg}</p></Card>}

      <Card>
        <h2 className="h-display text-xl">Status 3 lapis</h2>
        <ul className="divide-y divide-white/10">
          <Status on={!!s.icsGeneratedAt} label="1. Kalender (.ics)" detail="Alarm dari Apple Calendar — paling andal, tetap berbunyi walau aplikasi ditutup." />
          <Status on={perm === 'granted' && standalone} label="2. Notifikasi PWA" detail={perm === 'unsupported' ? 'Browser ini belum mendukung notifikasi web. Di iPhone: tambahkan ke Layar Utama dulu (iOS 16.4+).' : !standalone ? 'Buka aplikasi dari ikon Layar Utama agar notifikasi bisa diizinkan.' : 'Muncul saat aplikasi terbuka/baru diminimalkan. Tanpa server push, iOS tidak bisa mengirim saat aplikasi tertutup penuh.'} />
          <Status on={wakeLockSupported()} label="3. Timer dalam aplikasi" detail="Timer istirahat, bunyi bip, getar (Android) dan layar tetap menyala — aktif saat menekan MULAI LATIHAN." />
        </ul>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button className="btn-glass" onClick={downloadICS}>Unduh kalender</button>
          <button className="btn-glass" onClick={async () => { const p = await askNotif(); setPerm(p); if (p === 'granted') void notify('Jidni Getot', 'Notifikasi berfungsi ✅', 'test') }}>Tes notifikasi</button>
        </div>
      </Card>

      <Card>
        <h2 className="h-display mb-2 text-xl">Langkah di iPhone</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          <li>Buka situs ini di <b>Safari</b> (bukan Chrome/Instagram).</li>
          <li>Ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas).</li>
          <li>Pilih <b>Tambah ke Layar Utama</b> → <b>Tambah</b>.</li>
          <li>Tutup Safari, buka <b>Jidni Getot</b> dari ikon di Layar Utama.</li>
          <li>Tekan <b>MULAI PROGRAM</b> lalu <b>Izinkan</b> notifikasi.</li>
          <li>Di app Kalender, buat kalender baru bernama <b>Jidni Getot</b> (Kalender → Tambah Kalender).</li>
          <li>Buka berkas <b>jidni-getot-21-hari.ics</b> (dari unduhan / app Files) → <b>Tambah Semua</b> → pilih kalender <b>Jidni Getot</b>.</li>
          <li>Pastikan Pengaturan → Kalender → Notifikasi tidak dimatikan.</li>
        </ol>
        <p className="mt-2 text-xs text-mute">Bila unduhan tidak muncul di mode Layar Utama, buka situs di Safari biasa lalu tekan "Unduh kalender" dari sana.</p>
      </Card>

      <Card>
        <h2 className="h-display mb-2 text-xl">Hapus semua jadwal</h2>
        <p className="text-sm text-mute">Cara paling bersih: app Kalender → Kalender → ketuk (i) di "Jidni Getot" → <b>Hapus Kalender</b>. Semua 21 hari alarm hilang sekaligus.</p>
        <button className="btn-glass mt-3 w-full" onClick={() => downloadBlob(new Blob([buildICS(s, { cancel: true })], { type: 'text/calendar;charset=utf-8' }), 'jidni-getot-batal.ics')}>Unduh berkas pembatalan (.ics)</button>
        <p className="mt-2 text-xs text-mute">Berkas pembatalan memakai METHOD:CANCEL; dukungan Apple Calendar untuk ini tidak selalu konsisten, jadi utamakan hapus kalender.</p>
        {s.programStarted && <button className="btn mt-3 w-full border border-white/20 text-white" onClick={() => void patchSettings({ programStarted: false, icsGeneratedAt: undefined })}>Hentikan program (matikan reminder dalam aplikasi)</button>}
      </Card>
    </div>
  )
}
