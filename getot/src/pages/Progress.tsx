import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, BarChart } from 'recharts'
import { db } from '../lib/db'
import { useSettings } from '../lib/hooks'
import { nutritionTotals } from '../lib/checklist'
import { dateForDay } from '../lib/dates'
import { EXERCISES, MOVE_LIST, TARGETS } from '../data/program'
import { Card, PageHeader } from '../components/ui'
import type { Measurement, Photo, Pose } from '../lib/types'

const EVAL_DAYS = [1, 7, 14, 21]
const FIELDS: { k: keyof Measurement; l: string; u: string }[] = [
  { k: 'weight', l: 'Berat', u: 'kg' }, { k: 'chest', l: 'Lingkar dada', u: 'cm' }, { k: 'shoulder', l: 'Bahu', u: 'cm' },
  { k: 'waist', l: 'Pinggang', u: 'cm' }, { k: 'armRelaxed', l: 'Lengan rileks', u: 'cm' }, { k: 'armFlexed', l: 'Lengan kontraksi', u: 'cm' }, { k: 'thigh', l: 'Paha', u: 'cm' }
]
const POSES: Pose[] = ['depan', 'samping', 'belakang']

/** Kemiringan regresi linear (kg per hari). */
export function slope(points: { x: number; y: number }[]) {
  const n = points.length; if (n < 2) return 0
  const mx = points.reduce((a, p) => a + p.x, 0) / n, my = points.reduce((a, p) => a + p.y, 0) / n
  const num = points.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0), den = points.reduce((a, p) => a + (p.x - mx) ** 2, 0)
  return den ? num / den : 0
}

function Chart({ title, children, note }: { title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <Card>
      <h2 className="h-display mb-2 text-lg">{title}</h2>
      <div className="h-[170px]" aria-hidden>{children}</div>
      {note && <div className="mt-2 text-xs text-mute">{note}</div>}
    </Card>
  )
}
const axis = { stroke: 'rgba(255,255,255,.55)', fontSize: 11, tickLine: false, axisLine: false }
const tip = { contentStyle: { background: '#161616', border: '1px solid rgba(255,255,255,.15)', borderRadius: 12, color: '#fff' }, labelStyle: { color: '#fff' } }

export default function Progress() {
  const s = useSettings()
  const days = useLiveQuery(() => db.days.orderBy('day').toArray(), []) ?? []
  const sessions = useLiveQuery(() => db.sessions.orderBy('day').toArray(), []) ?? []
  const sets = useLiveQuery(() => db.sets.toArray(), []) ?? []
  const [exId, setExId] = useState('floor-press')
  if (!s) return null

  const daily = days.map(d => ({
    day: d.day, label: `H${d.day}`,
    weight: d.weightAm ?? null,
    protein: d.proteinManual ?? (nutritionTotals(d.day, d.checks, s.whey, d.foods).protein || null),
    sleep: d.sleepHours ?? null,
    recovery: d.recovery ?? null
  }))
  const weekAvg = [1, 2, 3].map(w => {
    const ws = daily.filter(d => Math.ceil(d.day / 7) === w && d.weight != null).map(d => d.weight as number)
    return ws.length ? Math.round((ws.reduce((a, b) => a + b, 0) / ws.length) * 100) / 100 : null
  })
  const withWeekly = daily.map(d => ({ ...d, avg: weekAvg[Math.ceil(d.day / 7) - 1] }))
  const wp = daily.filter(d => d.weight != null).map(d => ({ x: d.day, y: d.weight as number }))
  const perWeek = slope(wp) * 7
  const span = wp.length ? wp[wp.length - 1].x - wp[0].x : 0
  const trendNote = wp.length >= 4 && span >= 5
    ? perWeek < TARGETS.weightGainPerWeekMin
      ? `Tren ${perWeek.toFixed(2)} kg/minggu, di bawah target 0,25-0,5. Coba tambah porsi nasi atau camilan, jangan langsung menambah whey.`
      : perWeek > TARGETS.weightGainPerWeekMax
        ? `Tren ${perWeek.toFixed(2)} kg/minggu, di atas target 0,25-0,5. Wajar di awal (air & glikogen); bila berlanjut, kurangi sedikit porsi.`
        : `Tren ${perWeek.toFixed(2)} kg/minggu — sesuai target 0,25-0,5 kg/minggu. 👍`
    : 'Isi berat pagi minimal 4 kali dalam 5+ hari untuk melihat tren. Target realistis: naik 0,25-0,5 kg per minggu.'

  const vol = sessions.filter(x => x.finishedAt).map(x => ({ label: `H${x.day}`, volume: Math.round(x.volume ?? 0) }))
  const load = Object.values(sets.filter(x => x.exerciseId === exId).reduce<Record<number, { label: string; kg: number; reps: number }>>((acc, x) => {
    const cur = acc[x.day]
    if (!cur || x.weight > cur.kg || (x.weight === cur.kg && x.reps > cur.reps)) acc[x.day] = { label: `H${x.day}`, kg: x.weight, reps: x.reps }
    return acc
  }, {})).sort((a, b) => Number(a.label.slice(1)) - Number(b.label.slice(1)))
  const timed = EXERCISES[exId]?.timed

  return (
    <div className="space-y-4 land-cols">
      <PageHeader kicker="Grafik & evaluasi" title="Progres" />
      <Chart title="Berat badan pagi" note={trendNote}>
        <ResponsiveContainer><LineChart data={withWeekly} margin={{ left: -18, right: 8, top: 6 }}>
          <CartesianGrid stroke="rgba(255,255,255,.06)" vertical={false} />
          <XAxis dataKey="label" {...axis} /><YAxis domain={['dataMin - 0.5', 'dataMax + 0.5']} {...axis} />
          <Tooltip {...tip} />
          <Line type="monotone" dataKey="weight" name="Berat" stroke="#E10600" strokeWidth={2.5} dot={{ r: 3, fill: '#E10600' }} connectNulls />
          <Line type="stepAfter" dataKey="avg" name="Rata-rata minggu" stroke="#FFFFFF" strokeOpacity={0.6} strokeDasharray="4 4" dot={false} connectNulls />
        </LineChart></ResponsiveContainer>
      </Chart>
      <Chart title="Protein harian (g)" note={`Target ${TARGETS.proteinMin}-${TARGETS.proteinMax} g. Memakai isian manual, bila kosong dihitung dari checklist.`}>
        <ResponsiveContainer><LineChart data={daily} margin={{ left: -18, right: 8, top: 6 }}>
          <CartesianGrid stroke="rgba(255,255,255,.06)" vertical={false} /><XAxis dataKey="label" {...axis} /><YAxis {...axis} /><Tooltip {...tip} />
          <Line dataKey="protein" name="Protein" stroke="#E10600" strokeWidth={2.5} dot={{ r: 3, fill: '#E10600' }} connectNulls />
        </LineChart></ResponsiveContainer>
      </Chart>
      <Chart title="Tidur (jam) & pemulihan (1-5)">
        <ResponsiveContainer><LineChart data={daily} margin={{ left: -18, right: 8, top: 6 }}>
          <CartesianGrid stroke="rgba(255,255,255,.06)" vertical={false} /><XAxis dataKey="label" {...axis} /><YAxis {...axis} domain={[0, 10]} /><Tooltip {...tip} />
          <Line dataKey="sleep" name="Tidur" stroke="#E10600" strokeWidth={2.5} dot={{ r: 3, fill: '#E10600' }} connectNulls />
          <Line dataKey="recovery" name="Pemulihan" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={2} dot={{ r: 2, fill: '#fff' }} connectNulls />
        </LineChart></ResponsiveContainer>
      </Chart>
      <Chart title="Volume per sesi (kg)" note="Volume = beban per tangan × repetisi, semua set.">
        <ResponsiveContainer><BarChart data={vol} margin={{ left: -10, right: 8, top: 6 }}>
          <CartesianGrid stroke="rgba(255,255,255,.06)" vertical={false} /><XAxis dataKey="label" {...axis} /><YAxis {...axis} /><Tooltip {...tip} cursor={{ fill: 'rgba(255,255,255,.05)' }} />
          <Bar dataKey="volume" name="Volume" fill="#E10600" radius={[6, 6, 0, 0]} />
        </BarChart></ResponsiveContainer>
      </Chart>
      <Card>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="h-display text-lg">Beban per gerakan</h2>
          <select className="input !min-h-[44px] !w-auto max-w-[55%] text-sm" value={exId} onChange={e => setExId(e.target.value)} aria-label="Pilih gerakan">
            {MOVE_LIST.map(id => <option key={id} value={id}>{EXERCISES[id].name}</option>)}
          </select>
        </div>
        <div className="h-[170px]" aria-hidden>
          <ResponsiveContainer><LineChart data={load} margin={{ left: -18, right: 8, top: 6 }}>
            <CartesianGrid stroke="rgba(255,255,255,.06)" vertical={false} /><XAxis dataKey="label" {...axis} /><YAxis {...axis} /><Tooltip {...tip} />
            <Line dataKey={timed ? 'reps' : 'kg'} name={timed ? 'Detik' : 'kg / tangan'} stroke="#E10600" strokeWidth={2.5} dot={{ r: 3, fill: '#E10600' }} />
          </LineChart></ResponsiveContainer>
        </div>
        {!load.length && <p className="text-xs text-mute">Belum ada set tercatat untuk gerakan ini.</p>}
      </Card>
      <Evaluation startDate={s.startDate} />
    </div>
  )
}

function Evaluation({ startDate }: { startDate: string }) {
  const ms = useLiveQuery(() => db.measurements.toArray(), []) ?? []
  const photos = useLiveQuery(() => db.photos.toArray(), []) ?? []
  const [d, setD] = useState(1)
  const m = ms.find(x => x.day === d)
  const first = ms.find(x => x.day === 1)
  const latest = [...ms].filter(x => x.day !== 1 && FIELDS.some(f => x[f.k] != null)).sort((a, b) => b.day - a.day)[0]
  const save = (k: keyof Measurement, v: string) => {
    const n = parseFloat(v.replace(',', '.'))
    void db.measurements.put({ ...(m ?? { day: d }), day: d, date: dateForDay(startDate, d), [k]: Number.isFinite(n) ? n : null })
  }
  return (
    <>
      <Card>
        <h2 className="h-display mb-2 text-xl">Evaluasi fisik</h2>
        <div className="mb-3 flex gap-1" role="tablist">
          {EVAL_DAYS.map(x => <button key={x} role="tab" aria-selected={d === x} onClick={() => setD(x)} className={`min-h-[44px] flex-1 rounded-full text-sm font-semibold ${d === x ? 'bg-white text-black' : 'bg-white/5 text-mute'}`}>Hari {x}</button>)}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {FIELDS.map(f => (
            <label key={`${d}-${f.k}`} className="block"><span className="label">{f.l} ({f.u})</span>
              <input className="input mt-1" inputMode="decimal" defaultValue={(m?.[f.k] as number | null | undefined)?.toString() ?? ''} onChange={e => save(f.k, e.target.value)} /></label>
          ))}
        </div>
        <p className="label mt-4">Foto</p>
        <div className="mt-1 grid grid-cols-3 gap-2">
          {POSES.map(p => <PhotoSlot key={`${d}-${p}`} day={d} pose={p} photo={photos.find(x => x.day === d && x.pose === p)} />)}
        </div>
      </Card>
      <Card>
        <h2 className="h-display mb-2 text-xl">Hari 1 vs terbaru</h2>
        {first && latest ? (
          <>
            <table className="w-full text-sm">
              <thead><tr className="text-left text-mute"><th className="py-1 font-medium">Ukuran</th><th className="font-medium">H1</th><th className="font-medium">H{latest.day}</th><th className="font-medium">Selisih</th></tr></thead>
              <tbody>{FIELDS.map(f => {
                const a = first[f.k] as number | null | undefined, b = latest[f.k] as number | null | undefined
                const diff = a != null && b != null ? Math.round((b - a) * 10) / 10 : null
                return <tr key={f.k} className="border-t border-white/10"><td className="py-2">{f.l}</td><td>{a ?? '—'}</td><td>{b ?? '—'}</td><td className={diff && diff > 0 ? 'font-semibold' : 'text-mute'}>{diff == null ? '—' : `${diff > 0 ? '+' : ''}${diff} ${f.u}`}</td></tr>
              })}</tbody>
            </table>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {POSES.map(p => (
                <div key={p} className="col-span-2 grid grid-cols-2 gap-2">
                  <Thumb photo={photos.find(x => x.day === 1 && x.pose === p)} label={`H1 ${p}`} />
                  <Thumb photo={photos.find(x => x.day === latest.day && x.pose === p)} label={`H${latest.day} ${p}`} />
                </div>
              ))}
            </div>
          </>
        ) : <p className="text-sm text-mute">Isi evaluasi hari 1 dan minimal satu evaluasi berikutnya (hari 7/14/21) untuk melihat perbandingan.</p>}
      </Card>
    </>
  )
}

function useObjectUrl(blob?: Blob) {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  return url
}

function Thumb({ photo, label }: { photo?: Photo; label: string }) {
  const url = useObjectUrl(photo?.blob)
  return (
    <figure className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-white/5">
      {url ? <img src={url} alt={label} className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center text-xs text-mute">Belum ada</span>}
      <figcaption className="absolute bottom-1 left-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px]">{label}</figcaption>
    </figure>
  )
}

/** Perkecil foto ke maks 1280 px (hemat penyimpanan iPhone). */
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale)
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
    return await new Promise<Blob>(res => c.toBlob(b => res(b ?? file), 'image/jpeg', 0.85))
  } catch { return file }
}

function PhotoSlot({ day, pose, photo }: { day: number; pose: Pose; photo?: Photo }) {
  const url = useObjectUrl(photo?.blob)
  const onFile = async (f?: File) => {
    if (!f) return
    const blob = await shrink(f)
    await db.transaction('rw', db.photos, async () => {
      await db.photos.where('[day+pose]').equals([day, pose]).delete()
      await db.photos.add({ day, pose, blob, ts: Date.now() })
    })
  }
  return (
    <label className="relative block aspect-[3/4] cursor-pointer overflow-hidden rounded-2xl border border-dashed border-white/20 bg-white/5">
      {url ? <img src={url} alt={`Foto ${pose} hari ${day}`} className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center text-center text-xs text-mute">+ {pose}</span>}
      <span className="absolute bottom-1 left-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] capitalize">{pose}</span>
      <input type="file" accept="image/*" className="sr-only" onChange={e => void onFile(e.target.files?.[0])} aria-label={`Unggah foto ${pose} hari ${day}`} />
    </label>
  )
}

