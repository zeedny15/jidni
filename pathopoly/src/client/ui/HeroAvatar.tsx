import { heroOf, usePortraits } from '../lib/heroes';

/** Potret hero sederhana (SVG) bila WebGL tidak tersedia */
function FallbackFace({ pawn, full = false }: { pawn: string; full?: boolean }) {
  const h = heroOf(pawn);
  if (full) {
    return (
      <svg viewBox="0 0 100 140" className="h-full w-full">
        <ellipse cx="50" cy="134" rx="26" ry="4" fill="#0006" />
        <rect x="36" y="104" width="11" height="28" rx="5" fill={h.coat ? '#25324a' : h.scrub} />
        <rect x="53" y="104" width="11" height="28" rx="5" fill={h.coat ? '#25324a' : h.scrub} />
        <path d="M28 70 Q50 58 72 70 L76 112 Q50 120 24 112 Z" fill={h.coat ? '#eef2f7' : h.scrub} />
        <path d="M44 66 L50 92 L56 66 Z" fill={h.scrub} />
        <circle cx="50" cy="40" r="25" fill={h.skin} />
        <path d="M25 38 Q27 12 50 12 Q73 12 75 38 Q66 24 50 26 Q34 24 25 38Z" fill={h.hair} />
        <ellipse cx="41" cy="42" rx="3.4" ry="4.6" fill="#141826" />
        <ellipse cx="59" cy="42" rx="3.4" ry="4.6" fill="#141826" />
        <path d="M44 52 Q50 57 56 52" stroke="#7a2c33" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full">
      <path d="M14 100 Q16 74 50 72 Q84 74 86 100Z" fill={h.coat ? '#eef2f7' : h.scrub} />
      <path d="M42 74 L50 96 L58 74 Z" fill={h.scrub} />
      <circle cx="50" cy="44" r="28" fill={h.skin} />
      <path d="M22 42 Q24 12 50 12 Q76 12 78 42 Q68 26 50 28 Q32 26 22 42Z" fill={h.hair} />
      <ellipse cx="40" cy="47" rx="3.8" ry="5.2" fill="#141826" />
      <ellipse cx="60" cy="47" rx="3.8" ry="5.2" fill="#141826" />
      <path d="M43 58 Q50 64 57 58" stroke="#7a2c33" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function HeroImage({ pawn, full = false, className = '' }: { pawn: string; full?: boolean; className?: string }) {
  const p = usePortraits();
  const src = p[pawn + (full ? ':full' : '')];
  return src ? <img src={src} alt={heroOf(pawn).name} draggable={false} className={`object-contain ${className}`} /> : <div className={className}><FallbackFace pawn={pawn} full={full} /></div>;
}

/** Avatar bulat hero dengan cincin warna pemain */
export function HeroAvatar({ pawn, size = 40, color, ring = true, active = false, dim = false, className = '' }: { pawn: string; size?: number; color?: string; ring?: boolean; active?: boolean; dim?: boolean; className?: string }) {
  const h = heroOf(pawn);
  const c = color ?? h.color;
  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-full ${dim ? 'opacity-45 grayscale' : ''} ${className}`}
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 50% 30%, color-mix(in oklab, ${c} 55%, #ffffff) 0%, ${c} 55%, color-mix(in oklab, ${c} 50%, #050f1a) 100%)`,
        boxShadow: ring ? `0 0 0 ${Math.max(2, size * 0.05)}px ${active ? '#fff' : `color-mix(in oklab, ${c} 70%, #fff)`}, 0 ${size * 0.08}px ${size * 0.25}px -${size * 0.05}px #000c${active ? `, 0 0 ${size * 0.4}px ${c}` : ''}` : undefined,
      }}
    >
      <HeroImage pawn={pawn} className="absolute inset-0 h-full w-full translate-y-[6%] scale-[1.08]" />
    </div>
  );
}
