import { PAWNS } from '../../engine/pieces';
import { PawnIcon } from './Icons';

export function LogoMark({ size = 40, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="lm-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5ae9d1" />
          <stop offset="1" stopColor="#0f766e" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="58" height="58" rx="15" fill="url(#lm-g)" />
      <rect x="9.5" y="9.5" width="45" height="45" rx="9" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2" />
      <path className="ecg-line" d="M11 34h10l4-10 6 20 5-14 3 4h14" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Wordmark({ size = 'md', tagline = false, dark = false }: { size?: 'sm' | 'md' | 'lg' | 'xl'; tagline?: boolean; dark?: boolean }) {
  const cls = { sm: 'text-xl', md: 'text-2xl', lg: 'text-4xl', xl: 'text-5xl sm:text-7xl' }[size];
  const mark = { sm: 28, md: 34, lg: 48, xl: 72 }[size];
  return (
    <div className="flex items-center gap-3">
      <LogoMark size={mark} className="drop-shadow-[0_8px_20px_rgba(20,184,166,.35)] shrink-0" />
      <div className="leading-none">
        <div className={`font-display font-extrabold tracking-tight ${cls}`}>
          <span className={dark ? 'text-navy-900' : 'text-white'}>PATHO</span>
          <span className={dark ? 'text-brand-700' : 'text-gradient'}>POLY</span>
        </div>
        {tagline && <div className="mt-1.5 text-[0.7em] font-medium tracking-wide text-brand-200/80">Learn Pathophysiology Through Play</div>}
      </div>
    </div>
  );
}

/** Token pion 3D bergaya kepingan papan permainan */
export function PawnToken({ pawn, color, size = 28, active = false, dim = false }: { pawn: string; color: string; size?: number; active?: boolean; dim?: boolean }) {
  return (
    <div
      className={`relative grid place-items-center rounded-full ${dim ? 'opacity-40 grayscale' : ''}`}
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 35% 28%, color-mix(in oklab, ${color} 55%, white), ${color} 55%, color-mix(in oklab, ${color} 60%, black))`,
        boxShadow: `0 ${size * 0.12}px 0 color-mix(in oklab, ${color} 55%, black), 0 ${size * 0.25}px ${size * 0.4}px -${size * 0.1}px #000a${active ? `, 0 0 0 3px #fff, 0 0 18px 4px ${color}` : ''}`,
      }}
      title={PAWNS.find((p) => p.id === pawn)?.name}
    >
      <PawnIcon pawn={pawn} size={size * 0.56} className="text-white drop-shadow" strokeWidth={2.4} />
    </div>
  );
}

export function Coin({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="inline-block shrink-0">
      <defs>
        <radialGradient id="coin-g" cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#fff2c4" />
          <stop offset=".45" stopColor="#f5b83d" />
          <stop offset="1" stopColor="#b9770e" />
        </radialGradient>
      </defs>
      <circle cx="12" cy="12" r="10.5" fill="url(#coin-g)" stroke="#9a6209" strokeWidth="1" />
      <circle cx="12" cy="12" r="7" fill="none" stroke="#fff6" strokeWidth="1.2" />
      <path d="M8 12.5h2.2l1.2-3 1.8 6 1.4-3H16" fill="none" stroke="#7a4b05" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Money({ value, className = '', size = 14 }: { value: number; className?: string; size?: number }) {
  return (
    <span className={`inline-flex items-center gap-1 tabular-nums ${className}`}>
      <Coin size={size} />
      {value.toLocaleString('id-ID')}
    </span>
  );
}
