import { useEffect, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { heroOf } from '../lib/heroes';
import { sfx } from '../lib/sound';
import { HeroImage } from '../ui/HeroAvatar';
import { LogoMark } from '../components/Brand';

/**
 * Layar "VS" singkat saat lobby beralih ke permainan.
 * Dipanggil secara imperatif: playIntro(pemain, lanjut).
 */
interface IntroState {
  players: { name: string; hero: string }[];
  done: () => void;
  id: number;
}
let current: IntroState | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function playIntro(players: { name: string; hero: string }[], done: () => void) {
  current = { players, done, id: Date.now() };
  emit();
}

const DURATION = 2300;

export function IntroLayer() {
  const st = useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => current,
  );
  useEffect(() => {
    if (!st) return;
    sfx.whoosh();
    const t1 = setTimeout(() => sfx.start(), 380);
    // Ganti layar di belakang tirai, lalu buka tirai
    const t2 = setTimeout(() => st.done(), DURATION - 450);
    const t3 = setTimeout(() => {
      current = null;
      emit();
    }, DURATION);
    return () => [t1, t2, t3].forEach(clearTimeout);
  }, [st]);

  return (
    <AnimatePresence>
      {st && (
        <motion.div key={st.id} className="absolute inset-0 z-[90] overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.45 } }} data-testid="match-intro">
          <div className="absolute inset-0 game-bg" />
          <div className="absolute inset-0 hex-bg opacity-60" />
          {/* garis cahaya diagonal */}
          <motion.div className="absolute -inset-x-20 top-1/2 h-40 -translate-y-1/2 -rotate-6 bg-[linear-gradient(90deg,transparent,#2dd4bf33,#fff3,#2dd4bf33,transparent)]" initial={{ x: '-100%' }} animate={{ x: '100%' }} transition={{ duration: 1.1, ease: 'easeInOut' }} />
          <div className="relative flex h-full flex-col items-center justify-center gap-4 px-8">
            <motion.div initial={{ scale: 2.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.1 }} className="flex items-center gap-3">
              <LogoMark size={38} />
              <span className="font-game text-[15px] font-black uppercase tracking-[0.4em] text-brand-200">Pertandingan dimulai</span>
            </motion.div>
            <div className="flex w-full max-w-[1200px] items-end justify-center gap-3">
              {st.players.map((p, i) => {
                const h = heroOf(p.hero);
                const left = i < st.players.length / 2;
                return (
                  <motion.div
                    key={i}
                    className="relative flex min-w-0 flex-1 flex-col items-center"
                    style={{ maxWidth: 200 }}
                    initial={{ x: left ? -240 : 240, opacity: 0, skewX: left ? -8 : 8 }}
                    animate={{ x: 0, opacity: 1, skewX: 0 }}
                    transition={{ type: 'spring', stiffness: 200, damping: 20, delay: 0.15 + i * 0.07 }}
                  >
                    <div className="absolute inset-x-2 bottom-6 top-8 rounded-[28px] opacity-70 blur-2xl" style={{ background: h.color }} />
                    <div className="clip-hud relative w-full overflow-hidden" style={{ background: `linear-gradient(180deg, ${h.color}aa, #061325 80%)` }}>
                      <HeroImage pawn={p.hero} full className="relative aspect-[3/4] w-full drop-shadow-[0_10px_16px_#000c]" />
                    </div>
                    <div className="relative -mt-4 w-[92%] bg-navy-950/90 px-2 py-1.5 text-center ring-1 ring-white/15 clip-hud-sm">
                      <div className="truncate font-game text-[15px] font-black uppercase italic">{p.name}</div>
                      <div className="truncate text-[10.5px] font-semibold" style={{ color: `color-mix(in oklab, ${h.color} 60%, white)` }}>
                        {h.name}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
            <motion.div
              className="font-game text-[64px] font-black italic leading-none text-white text-stroke text-glow"
              initial={{ scale: 3, opacity: 0, rotate: -8 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 16, delay: 0.55 }}
            >
              VS
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
