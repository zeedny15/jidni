import { useEffect, useRef, useState } from 'react';

/**
 * Dadu kubus 3D (CSS 3D transform). Saat dilempar, dadu terlempar,
 * berputar beberapa kali, memantul, lalu berhenti tepat di sisi hasil.
 */
const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[27, 27], [73, 73]],
  3: [[25, 25], [50, 50], [75, 75]],
  4: [[27, 27], [73, 27], [27, 73], [73, 73]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

// Rotasi kubus agar sisi bernilai n menghadap kamera
const FACE_ROT: Record<number, [number, number]> = {
  1: [0, 0],
  6: [0, 180],
  2: [-90, 0],
  5: [90, 0],
  3: [0, -90],
  4: [0, 90],
};

function Face({ n, transform, size }: { n: number; transform: string; size: number }) {
  return (
    <div
      className="absolute inset-0 rounded-[18%]"
      style={{
        transform: `${transform} translateZ(${size / 2}px)`,
        background: 'radial-gradient(circle at 30% 25%, #ffffff, #eef3f8 55%, #d5dee8)',
        boxShadow: 'inset 0 0 0 1px #ffffffcc, inset 0 -3px 8px #9fb0c255',
        backfaceVisibility: 'hidden',
      }}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
        {PIPS[n].map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y + 1.2} r={n === 1 ? 12 : 9} fill="#ffffff" opacity="0.8" />
            <circle cx={x} cy={y} r={n === 1 ? 12 : 9} fill={n === 1 ? '#e5484d' : '#0b2036'} />
          </g>
        ))}
      </svg>
    </div>
  );
}

export function Die3D({ value, rollId, size = 56, delay = 0, spin = 1, tilt = 22 }: { value: number; rollId: number; size?: number; delay?: number; spin?: number; tilt?: number }) {
  const [rot, setRot] = useState(() => FACE_ROT[value] ?? [0, 0]);
  const [phase, setPhase] = useState<'idle' | 'throw'>('idle');
  const turns = useRef({ x: 0, y: 0 });
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      setRot(FACE_ROT[value]);
      return;
    }
    // Tambah 2–3 putaran penuh supaya terlihat berguling
    turns.current = { x: turns.current.x + 720 * spin, y: turns.current.y + 1080 * spin };
    const [fx, fy] = FACE_ROT[value];
    setPhase('throw');
    const t = setTimeout(() => setRot([turns.current.x + fx, turns.current.y + fy]), 20 + delay);
    const t2 = setTimeout(() => setPhase('idle'), 1000 + delay);
    return () => (clearTimeout(t), clearTimeout(t2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rollId]);

  useEffect(() => {
    // Nilai berubah tanpa lemparan (mis. memuat ulang): langsung tampilkan
    if (phase === 'idle') {
      const [fx, fy] = FACE_ROT[value];
      setRot([turns.current.x + fx, turns.current.y + fy]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className="relative" style={{ width: size, height: size, perspective: size * 6 }}>
      {/* bayangan di lantai */}
      <div
        className="absolute left-1/2 top-full h-[18%] w-[90%] -translate-x-1/2 rounded-full bg-black/45 blur-[4px]"
        style={{ animation: phase === 'throw' ? `die-shadow 0.95s ${delay}ms cubic-bezier(.2,.7,.3,1) both` : undefined }}
      />
      <div className="h-full w-full" style={{ animation: phase === 'throw' ? `die-hop 0.95s ${delay}ms cubic-bezier(.2,.7,.3,1) both` : undefined }}>
        <div
          className="relative h-full w-full"
          style={{
            transformStyle: 'preserve-3d',
            // kemiringan diam agar sisi atas & samping kubus terlihat
            transform: `rotateX(-18deg) rotateY(${tilt}deg) rotateX(${rot[0]}deg) rotateY(${rot[1]}deg)`,
            transition: phase === 'throw' ? `transform 0.95s cubic-bezier(.15,.65,.25,1) ${delay}ms` : 'transform 0.25s ease-out',
          }}
        >
          <Face n={1} transform="" size={size} />
          <Face n={6} transform="rotateY(180deg)" size={size} />
          <Face n={2} transform="rotateX(90deg)" size={size} />
          <Face n={5} transform="rotateX(-90deg)" size={size} />
          <Face n={3} transform="rotateY(90deg)" size={size} />
          <Face n={4} transform="rotateY(-90deg)" size={size} />
          {/* inti gelap agar sela antarsisi tidak tembus */}
          <div className="absolute inset-[6%] rounded-[14%] bg-[#c9d4df]" style={{ transform: 'translateZ(0)' }} />
        </div>
      </div>
    </div>
  );
}

export function Dice3D({ dice, rollId, size = 56 }: { dice: [number, number] | null; rollId: number; size?: number }) {
  const [a, b] = dice ?? [5, 2];
  return (
    <div className="flex items-center" style={{ gap: size * 0.45 }}>
      <Die3D value={a} rollId={rollId} size={size} />
      <Die3D value={b} rollId={rollId} size={size} delay={70} spin={-1} tilt={-22} />
    </div>
  );
}
