import type { ReactNode } from 'react'

export function Card({ children, className = '', strong = false }: { children: ReactNode; className?: string; strong?: boolean }) {
  return <section className={`${strong ? 'glass-strong' : 'glass'} p-4 ${className}`}>{children}</section>
}

export function PageHeader({ kicker, title, right }: { kicker?: string; title: string; right?: ReactNode }) {
  return (
    <header className="safe-top mb-4 flex items-end justify-between gap-3 px-1">
      <div>
        {kicker && <p className="label uppercase tracking-[.18em]">{kicker}</p>}
        <h1 className="h-display text-[34px]">{title}</h1>
      </div>
      {right}
    </header>
  )
}

export function Ring({ pct, size = 112, stroke = 10, children }: { pct: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r
  return (
    <div className="relative" style={{ width: size, height: size }} role="img" aria-label={`Progres ${Math.round(pct * 100)} persen`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.10)" strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#E10600" strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, pct))}
          style={{ transition: 'stroke-dashoffset .6s ease-out', filter: 'drop-shadow(0 0 6px rgba(225,6,0,.6))' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  )
}

export function Check({ on, label, small }: { on: boolean; label?: string; small?: boolean }) {
  return (
    <span aria-hidden={!label} aria-label={label}
      className={`grid ${small ? 'h-5 w-5' : 'h-7 w-7'} shrink-0 place-items-center rounded-full border transition ${on ? 'border-red bg-red shadow-[0_0_12px_rgba(225,6,0,.6)]' : 'border-white/30 bg-white/5'}`}>
      {on && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7" /></svg>}
    </span>
  )
}

export function Stat({ label, value, unit }: { label: string; value: ReactNode; unit?: string }) {
  return (
    <div className="min-w-0">
      <p className="label">{label}</p>
      <p className="num text-[26px] leading-tight">{value}{unit && <span className="ml-1 font-sans text-sm font-medium text-mute">{unit}</span>}</p>
    </div>
  )
}

export function Stepper({ value, onChange, step = 1, min = 0, max = 999, label, unit }: { value: number; onChange: (n: number) => void; step?: number; min?: number; max?: number; label: string; unit?: string }) {
  const set = (n: number) => onChange(Math.min(max, Math.max(min, Math.round(n * 100) / 100)))
  return (
    <div>
      <p className="label mb-1">{label}</p>
      <div className="flex items-center gap-1 rounded-2xl border border-white/10 bg-white/5 p-1">
        <button type="button" className="grid h-12 w-12 place-items-center rounded-xl bg-white/5 text-2xl active:bg-white/10" onClick={() => set(value - step)} aria-label={`Kurangi ${label}`}>−</button>
        <input aria-label={label} inputMode="decimal" className="num w-full min-w-0 bg-transparent text-center text-[28px] outline-none" value={value}
          onChange={e => { const n = parseFloat(e.target.value.replace(',', '.')); if (!Number.isNaN(n)) set(n); else if (e.target.value === '') onChange(0) }} />
        <button type="button" className="grid h-12 w-12 place-items-center rounded-xl bg-white/5 text-2xl active:bg-white/10" onClick={() => set(value + step)} aria-label={`Tambah ${label}`}>+</button>
      </div>
      {unit && <p className="mt-1 text-center text-xs text-mute">{unit}</p>}
    </div>
  )
}
