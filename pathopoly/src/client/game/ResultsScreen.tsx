import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import confetti from 'canvas-confetti';
import { ArrowUpCircle, Check, Crown, Home, RotateCcw, Skull, Sparkles, Timer, Trophy, X } from 'lucide-react';
import type { GameState } from '../../engine/types';
import { Coin } from '../components/Brand';
import { mmss } from '../components/game/Clock';
import { HeroAvatar, HeroImage } from '../ui/HeroAvatar';
import { GameButton } from '../ui/Game';
import { heroOf } from '../lib/heroes';
import { recordMatch, titleOf, type MatchReward } from '../lib/profile';
import { getPrefs } from '../lib/prefs';
import { sfx } from '../lib/sound';

/** Layar hasil akhir: podium hero, peringkat & statistik, serta hadiah XP/MedCoin */
export function ResultsScreen({ state, meId, mode, onHome, onRematch, rematchLabel }: { state: GameState; meId: string | null; mode: 'local' | 'online'; onHome: () => void; onRematch?: () => void; rematchLabel?: string }) {
  const r = state.rankings ?? [];
  const P = (id: string) => state.players.find((p) => p.id === id)!;
  const winner = state.winnerId ? P(state.winnerId) : null;
  const [reward] = useState<MatchReward | null>(() => recordMatch(state, meId, mode));

  useEffect(() => {
    sfx.fanfare();
    if (getPrefs().reducedMotion) return;
    const end = Date.now() + 2000;
    const colors = ['#2dd4bf', '#f5b83d', '#ffffff', winner?.color ?? '#14b8a6'];
    const frame = () => {
      confetti({ particleCount: 4, angle: 60, spread: 60, origin: { x: 0, y: 0.75 }, colors, zIndex: 90 });
      confetti({ particleCount: 4, angle: 120, spread: 60, origin: { x: 1, y: 0.75 }, colors, zIndex: 90 });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  }, [winner?.color]);

  const podium = r.filter((x) => !x.bankrupt).slice(0, 3);
  const order = [podium[1], podium[0], podium[2]].filter(Boolean);
  const reason = state.endReason === 'timeUp' ? 'Waktu habis · pemenang dari total kekayaan' : state.endReason === 'manual' ? 'Diakhiri · pemenang dari total kekayaan' : 'Pemain terakhir yang bertahan';

  return (
    <div className="absolute inset-0 overflow-hidden game-bg" data-testid="results">
      <div className="absolute inset-0 hex-bg opacity-50" />
      {winner && <div className="absolute left-[28%] top-[30%] size-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-30 blur-[90px]" style={{ background: winner.color }} />}
      <div className="relative flex h-full gap-5 p-5">
        {/* Podium */}
        <div className="flex min-w-0 flex-[1.15] flex-col">
          <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="text-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-400/15 px-4 py-1 font-game text-[13px] font-bold uppercase tracking-[0.2em] text-amber-200 ring-1 ring-amber-300/30">
              <Trophy size={15} /> Hasil akhir
            </div>
            <h1 className="mt-2 font-game text-[44px] font-black uppercase italic leading-none text-white text-stroke text-glow">{winner ? `${winner.name} menang!` : 'Hasil seri!'}</h1>
            <div className="mt-1.5 flex items-center justify-center gap-3 text-[13px] text-slate-300">
              <span>{reason}</span>
              <span className="flex items-center gap-1 text-slate-400">
                <Timer size={13} /> {mmss(state.clock.elapsedMs)}
              </span>
            </div>
          </motion.div>
          <div className="flex min-h-0 flex-1 items-end justify-center gap-3 pt-2">
            {order.map((row) => {
              const p = P(row.playerId);
              const h = heroOf(p.pawn);
              const tall = row.rank === 1 ? '34%' : row.rank === 2 ? '24%' : '16%';
              return (
                <motion.div key={row.playerId} initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.25 + (3 - row.rank) * 0.18, type: 'spring', stiffness: 160, damping: 18 }} className="flex h-full w-[30%] max-w-[230px] flex-col items-center justify-end">
                  {row.rank === 1 && (
                    <motion.div animate={{ y: [0, -6, 0], rotate: [-4, 4, -4] }} transition={{ repeat: Infinity, duration: 2.4 }}>
                      <Crown className="text-amber-300 drop-shadow-[0_0_12px_#fbbf24]" size={34} fill="#fbbf24" />
                    </motion.div>
                  )}
                  <div className="relative min-h-0 w-full flex-1">
                    <HeroImage pawn={p.pawn} full className="absolute inset-0 h-full w-full object-bottom drop-shadow-[0_14px_20px_#000c]" />
                  </div>
                  <div className="w-full text-center">
                    <div className="truncate font-game text-[17px] font-black">{p.name}</div>
                    <div className="flex items-center justify-center gap-1 font-game text-[15px] font-bold text-amber-200">
                      <Coin size={14} /> {row.wealth.toLocaleString('id-ID')}
                    </div>
                  </div>
                  <div className="clip-hud mt-1 flex w-full items-start justify-center pt-2 font-game text-[38px] font-black italic text-white" style={{ height: tall, minHeight: 50, background: `linear-gradient(180deg, ${h.color}, color-mix(in oklab, ${h.color} 35%, #061325))` }}>
                    {row.rank}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Peringkat & hadiah */}
        <div className="flex w-[44%] min-w-0 flex-col gap-3">
          {reward && <RewardCard reward={reward} />}
          <div className="hud clip-hud min-h-0 flex-1 overflow-y-auto scrollbar-thin p-2.5">
            {r.map((row, i) => {
              const p = P(row.playerId);
              const total = row.correct + row.wrong;
              return (
                <motion.div key={row.playerId} initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.4 + i * 0.08 }} className={`flex items-center gap-2.5 rounded-xl px-2 py-1.5 ${row.playerId === meId ? 'bg-white/10 ring-1 ring-white/20' : ''}`}>
                  <span className="w-6 text-center font-game text-[20px] font-black italic">{row.bankrupt ? <Skull size={16} className="mx-auto text-red-300" /> : row.rank}</span>
                  <HeroAvatar pawn={p.pawn} color={p.color} size={34} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-game text-[14px] font-extrabold">{p.name}</div>
                    <div className="truncate text-[10.5px] text-slate-400">
                      Koin {row.coins.toLocaleString('id-ID')} · Petak {row.propertyValue.toLocaleString('id-ID')} · Modul {row.moduleValue.toLocaleString('id-ID')} · Sert. {row.certificateValue.toLocaleString('id-ID')}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center justify-end gap-1 font-game text-[15px] font-black text-amber-200">
                      <Coin size={13} />
                      {row.wealth.toLocaleString('id-ID')}
                    </div>
                    <div className="flex items-center justify-end gap-1.5 text-[11px] font-bold">
                      <span className="flex items-center text-green-300">
                        <Check size={11} strokeWidth={3} />
                        {row.correct}
                      </span>
                      <span className="flex items-center text-red-300">
                        <X size={11} strokeWidth={3} />
                        {row.wrong}
                      </span>
                      <span className="text-slate-400">{total ? Math.round((row.correct / total) * 100) : 0}%</span>
                    </div>
                  </div>
                </motion.div>
              );
            })}
            <p className="px-2 pt-2 text-[10.5px] leading-snug text-slate-500">Kekayaan = koin + harga petak + nilai Modul Pemahaman + nilai Sertifikat Kompetensi. Kekayaan sama → jawaban benar terbanyak menang.</p>
          </div>
          <div className="flex gap-2">
            {onRematch && (
              <GameButton tone="gold" size="lg" className="shine flex-1" onClick={onRematch} icon={<RotateCcw size={19} />} testId="rematch">
                {rematchLabel ?? 'MAIN LAGI'}
              </GameButton>
            )}
            <GameButton tone="ghost" size="lg" className="flex-1" onClick={onHome} icon={<Home size={19} />} testId="to-lobby">
              LOBBY
            </GameButton>
          </div>
        </div>
      </div>
    </div>
  );
}

function RewardCard({ reward }: { reward: MatchReward }) {
  const up = reward.levelAfter > reward.levelBefore;
  return (
    <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.9, type: 'spring', stiffness: 260, damping: 18 }} className="clip-hud relative overflow-hidden bg-[linear-gradient(120deg,#0f766e,#0b2a40_60%,#3b1d6e)] p-3 ring-1 ring-inset ring-brand-300/30">
      <div className="absolute inset-0 hex-bg opacity-40" />
      <div className="relative flex items-center gap-3">
        <Sparkles className="shrink-0 text-amber-300" size={26} />
        <div className="min-w-0 flex-1">
          <div className="font-game text-[11px] font-bold uppercase tracking-[0.2em] text-brand-200">Hadiah pertandingan</div>
          <div className="mt-0.5 flex items-center gap-4 font-game text-[22px] font-black">
            <span className="text-sky-200">+{reward.xp} XP</span>
            <span className="flex items-center gap-1.5 text-amber-200">
              +<Coin size={18} /> {reward.medcoin} MedCoin
            </span>
          </div>
        </div>
        {up && (
          <motion.div animate={{ scale: [1, 1.08, 1] }} transition={{ repeat: Infinity, duration: 1.4 }} className="rounded-xl bg-amber-400 px-2.5 py-1 text-center font-game text-navy-950">
            <div className="flex items-center gap-1 text-[11px] font-black uppercase">
              <ArrowUpCircle size={13} /> Naik level
            </div>
            <div className="text-[18px] font-black leading-none">Lv {reward.levelAfter}</div>
            <div className="text-[9.5px] font-bold">{titleOf(reward.levelAfter)}</div>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
