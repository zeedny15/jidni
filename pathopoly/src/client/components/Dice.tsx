import { motion } from 'motion/react';
import { useEffect, useState } from 'react';

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

export function Die({ value, rolling, size = 56, delay = 0 }: { value: number; rolling: boolean; size?: number; delay?: number }) {
  const [face, setFace] = useState(value);
  useEffect(() => {
    if (!rolling) {
      setFace(value);
      return;
    }
    const t = setInterval(() => setFace(1 + Math.floor(Math.random() * 6)), 70);
    return () => clearInterval(t);
  }, [rolling, value]);
  return (
    <motion.div
      animate={rolling ? { rotate: [0, 120, 250, 360], y: [0, -18, 4, 0], scale: [1, 1.08, 0.96, 1] } : { rotate: 0, y: 0, scale: 1 }}
      transition={rolling ? { duration: 0.55, repeat: Infinity, ease: 'easeInOut', delay } : { type: 'spring', stiffness: 500, damping: 18 }}
      className="relative rounded-[22%]"
      style={{
        width: size,
        height: size,
        background: 'linear-gradient(145deg,#ffffff,#e9eef3)',
        boxShadow: '0 1px 0 #fff inset, 0 -4px 0 #c5cfd9 inset, 0 10px 18px -6px #0008',
      }}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
        {PIPS[face].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={face === 1 ? 11 : 9} fill={face === 1 ? '#e5484d' : '#0b2036'} />
        ))}
      </svg>
    </motion.div>
  );
}

export function DicePair({ dice, rolling, size = 56 }: { dice: [number, number] | null; rolling: boolean; size?: number }) {
  const [a, b] = dice ?? [5, 2];
  return (
    <div className="flex items-center gap-3">
      <Die value={a} rolling={rolling} size={size} />
      <Die value={b} rolling={rolling} size={size} delay={0.08} />
    </div>
  );
}
