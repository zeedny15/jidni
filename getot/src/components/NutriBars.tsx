import { TARGETS } from '../data/program'

export interface NutriSnap { p: number; k: number; addP?: number; addK?: number }

const fmt = (n: number) => Math.round(n).toLocaleString('id-ID')

/** Bar progres dengan pita target: merah = sudah dimakan, arsiran = kalau ditambah. Angka ditulis langsung. */
function Bar({ label, unit, now, add = 0, min, max, floor }: { label: string; unit: string; now: number; add?: number; min: number; max: number; floor: number }) {
  const after = now + add
  const scale = Math.max(floor, after * 1.08)
  const x = (v: number) => Math.max(0, Math.min(100, (v / scale) * 100))
  const status = after < min ? `kurang ${fmt(min - after)} ${unit}` : after <= max ? 'masuk target ✓' : `lewat ${fmt(after - max)} ${unit} ⚠️`
  const addW = Math.max(0, x(after) - x(now))
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold text-white">{label}</span>
        <span className="text-mute">target {fmt(min)}-{fmt(max)} {unit}</span>
      </div>
      <div className="relative mt-2 h-3 rounded-[4px] bg-white/[.08]">
        {/* isi merah sampai batas atas target; kelebihan di atas target diarsir */}
        <div className="absolute inset-y-0 left-0 rounded-[4px] bg-red" style={{ width: `${x(Math.min(now, max))}%` }} title={`Sudah ${fmt(now)} ${unit}`} />
        {now > max && (
          <div className="absolute inset-y-0 rounded-r-[4px]" title={`Lewat ${fmt(now - max)} ${unit}`}
            style={{ left: `${x(max)}%`, width: `${x(now) - x(max)}%`, background: 'repeating-linear-gradient(135deg, #E10600 0 3px, #5a0200 3px 6px)' }} />
        )}
        {add > 0 && (
          <div className="absolute inset-y-0 rounded-[4px]" title={`+${fmt(add)} ${unit} kalau dimakan`}
            style={{ left: `calc(${x(now)}% + 2px)`, width: `max(4px, calc(${addW}% - 2px))`, background: 'repeating-linear-gradient(135deg, rgba(255,255,255,.85) 0 3px, rgba(255,255,255,.2) 3px 6px)' }} />
        )}
        {/* pita target: dua garis tipis putih di batas bawah & atas */}
        {[min, max].map(v => <span key={v} aria-hidden className="absolute -inset-y-1 w-[2px] rounded bg-white" style={{ left: `calc(${x(v)}% - 1px)` }} />)}
      </div>
      <p className="mt-1.5 text-[12.5px] leading-snug">
        <span className="font-semibold">{fmt(now)} {unit} sudah</span>
        {add > 0 && <span> · +{fmt(add)} kalau dimakan</span>}
        <span className={after > max ? ' font-semibold text-white' : ' text-mute'}> · {status}</span>
      </p>
    </div>
  )
}

export default function NutriBars({ c }: { c: NutriSnap }) {
  return (
    <div className="mt-3 space-y-3 rounded-2xl border border-white/10 bg-black/35 p-3" role="group" aria-label="Grafik protein dan kalori hari ini">
      <Bar label="Protein" unit="g" now={c.p} add={c.addP} min={TARGETS.proteinMin} max={TARGETS.proteinMax} floor={160} />
      <Bar label="Kalori" unit="kkal" now={c.k} add={c.addK} min={TARGETS.kcalMin} max={TARGETS.kcalMax} floor={3000} />
    </div>
  )
}
