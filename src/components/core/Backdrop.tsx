import type { CSSProperties } from "react";

/**
 * The room behind the glass: soft daylight and the engraved dial of an optical
 * bench. The lines give the clear panels something to bend.
 */
const ticks = (radius: number, count: number, length: number, every: number) =>
  Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    const l = i % every === 0 ? length * 2 : length;
    const p = (r: number) => `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
    return `M${p(radius)}L${p(radius + l)}`;
  }).join("");

const FINE = ticks(318, 180, 5, 15);
const WIDE = ticks(560, 240, 7, 20);

/** Engraved rings around a centre: JARVIS at the command center, a corner of the room elsewhere. */
export function Dial({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg aria-hidden viewBox="-900 -900 1800 1800" className={`pointer-events-none h-[1800px] w-[1800px] max-w-none -translate-x-1/2 -translate-y-1/2 ${className ?? ""}`} style={style} fill="none" stroke="var(--arc)">
      <circle r="226" />
      <g style={{ animation: "orbit 240s linear infinite" }}>
        <path d={FINE} />
        <circle r="342" strokeDasharray="2 10" />
      </g>
      <circle r="452" />
      <g style={{ animation: "orbit 420s linear infinite reverse" }}>
        <path d={WIDE} />
        <path d="M-560 0A560 560 0 0 1 -396 -396" stroke="var(--gold-fill)" strokeWidth="1.5" opacity=".7" />
        <path d="M560 0A560 560 0 0 1 485 280" stroke="var(--ice-fill)" strokeWidth="1.5" opacity=".9" />
      </g>
      <circle r="720" />
      <circle r="868" strokeDasharray="1 13" strokeLinecap="round" />
    </svg>
  );
}

export function Backdrop({ dial }: { dial: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-20 overflow-hidden bg-bg">
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(60rem 42rem at 50% 24%, color-mix(in srgb, var(--bg-lift) 92%, transparent), transparent 70%), radial-gradient(48rem 40rem at 96% 88%, var(--bg-ice), transparent 68%), radial-gradient(40rem 34rem at -4% 6%, color-mix(in srgb, var(--gold-fill) 15%, transparent), transparent 70%)",
        }}
      />
      {dial && <Dial className="absolute top-0 left-full" />}
      {/* Bends the backdrop behind .glass-clear, like looking through moving water. */}
      <svg className="absolute size-0">
        <filter id="liquid-glass" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.011 0.017" numOctaves="2" seed="7" result="n" />
          <feGaussianBlur in="n" stdDeviation="3" result="s" />
          <feDisplacementMap in="SourceGraphic" in2="s" scale="46" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
    </div>
  );
}
