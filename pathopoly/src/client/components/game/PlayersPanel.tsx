import { motion, useSpring, useTransform } from 'motion/react';
import { useEffect } from 'react';
import type { PlayerState } from '../../../engine/types';
import { HeroAvatar } from '../../ui/HeroAvatar';

export function Avatar({ p, size = 36 }: { p: Pick<PlayerState, 'avatar' | 'color'> & { pawn?: string }; size?: number }) {
  if (p.pawn) return <HeroAvatar pawn={p.pawn} size={size} color={p.color} />;
  return (
    <div
      className="grid shrink-0 place-items-center rounded-full"
      style={{ width: size, height: size, fontSize: size * 0.55, background: `radial-gradient(circle at 30% 25%, color-mix(in oklab, ${p.color} 40%, white), ${p.color})`, boxShadow: `0 0 0 2px #ffffff22` }}
    >
      <span className="leading-none">{p.avatar}</span>
    </div>
  );
}

export function AnimatedNumber({ value }: { value: number }) {
  const spring = useSpring(value, { stiffness: 120, damping: 20 });
  const text = useTransform(spring, (v) => Math.round(v).toLocaleString('id-ID'));
  useEffect(() => {
    spring.set(value);
  }, [value, spring]);
  return <motion.span className="tabular-nums">{text}</motion.span>;
}
