import { AnimatePresence, motion } from 'motion/react';
import { ShieldAlert } from 'lucide-react';
import type { GameState } from '../../engine/types';
import { expectedActor } from '../../engine/engine';
import { BOARD } from '../../engine/board';
import { LogoMark } from '../components/Brand';
import { HeroAvatar } from '../ui/HeroAvatar';
import type { FxState } from '../lib/useEventPlayer';
import { Dice3D } from './Dice3D';

/** Status singkat permainan (lemparan awal, tindakan tertunda, isolasi, total dadu) */
export function BoardStatus({ state: s, fx }: { state: GameState; fx: FxState }) {
  const cur = s.players[s.current];
  const actor = expectedActor(s);
  const who = s.players.find((p) => p.id === actor);

  let status: React.ReactNode = null;
  if (s.stage === 'initialRoll') {
    status = (
      <div className="flex flex-col items-center gap-1.5">
        <div className="font-game text-[max(10px,1.5cqw)] font-bold uppercase tracking-[0.18em] text-brand-200">Lempar dadu · nilai tertinggi mulai</div>
        <div className="flex flex-wrap justify-center gap-1">
          {s.players
            .filter((p) => !p.bankrupt)
            .map((p) => {
              const v = p.id in s.orderRolls ? s.orderRolls[p.id] : undefined;
              return (
                <span key={p.id} className="flex items-center gap-1 rounded-full bg-navy-950/70 py-0.5 pl-0.5 pr-2 ring-1 ring-white/10">
                  <HeroAvatar pawn={p.pawn} color={p.color} size={20} ring={false} />
                  <span className="font-game text-[max(10px,1.3cqw)] font-black tabular-nums">{v === undefined ? '✓' : (v ?? '…')}</span>
                </span>
              );
            })}
        </div>
      </div>
    );
  } else if (s.stage === 'finished') {
    status = <div className="font-game text-[max(14px,2.6cqw)] font-black uppercase italic text-white text-glow">Permainan selesai!</div>;
  } else if (s.pending && who) {
    const label =
      s.pending.kind === 'question'
        ? 'Kartu Kasus Klinis'
        : s.pending.kind === 'buyOffer'
          ? `Tawaran: ${BOARD[s.pending.square].name}`
          : s.pending.kind === 'rentOffer'
            ? 'Membayar sewa'
            : 'Pelunasan kewajiban';
    status = (
      <div className="rounded-full bg-amber-400/15 px-3 py-1 font-game text-[max(10px,1.35cqw)] font-bold text-amber-100 ring-1 ring-amber-300/30">
        {label} · {who.name}
      </div>
    );
  } else if (s.stage === 'preRoll' && cur.inIsolation) {
    status = (
      <div className="flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 font-game text-[max(10px,1.35cqw)] font-bold text-amber-100 ring-1 ring-amber-300/30">
        <ShieldAlert size={14} /> Ruang Isolasi · giliran {cur.isolationTurns + 1}/3
      </div>
    );
  } else if (s.dice && s.stage === 'postRoll' && !fx.rolling) {
    status = (
      <div className="font-game text-[max(11px,1.6cqw)] font-black text-white/90">
        Total {s.dice[0] + s.dice[1]}
        {s.dice[0] === s.dice[1] && <span className="ml-1.5 rounded bg-amber-400 px-1.5 text-navy-950">KEMBAR</span>}
      </div>
    );
  }
  return status;
}

/** Pil "Giliran …" dengan warna pemain aktif */
export function TurnPill({ state: s, size }: { state: GameState; size: number }) {
  const cur = s.players[s.current];
  return (
    <AnimatePresence mode="popLayout">
      {s.stage !== 'initialRoll' && s.stage !== 'finished' && (
        <motion.div
          key={cur.id}
          initial={{ x: 30, opacity: 0, scale: 0.9 }}
          animate={{ x: 0, opacity: 1, scale: 1 }}
          exit={{ x: -30, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          className="flex items-center gap-2 rounded-full py-[3px] pl-[3px] pr-4 shadow-lg"
          style={{ background: `linear-gradient(90deg, ${cur.color}, color-mix(in oklab, ${cur.color} 40%, #071a2c))` }}
          data-tour="turn"
        >
          <HeroAvatar pawn={cur.pawn} color={cur.color} size={size} ring={false} />
          <span className="font-game text-[max(11px,1.7cqw)] font-black uppercase italic text-white drop-shadow">Giliran {cur.name}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Area tengah papan 2D: logo, giliran, dadu 3D, dan status singkat */
export function BoardCenter({ state: s, fx, diceSize }: { state: GameState; fx: FxState; diceSize: number }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-[3.5%] p-[5%]">
      <div className="flex items-center gap-[2cqw]">
        <LogoMark size={diceSize * 0.62} className="drop-shadow-[0_0_18px_#2dd4bf88]" />
        <div className="font-game text-[max(16px,5.2cqw)] font-black italic leading-none tracking-tight">
          <span className="text-white">PATHO</span>
          <span className="bg-gradient-to-r from-brand-200 to-brand-400 bg-clip-text text-transparent">POLY</span>
        </div>
      </div>
      <TurnPill state={s} size={diceSize * 0.5} />
      <div data-tour="dice" className="relative py-[2%]">
        <div className="absolute inset-x-[-20%] inset-y-[-10%] rounded-[50%] bg-brand-400/10 blur-xl" />
        <Dice3D dice={fx.dice} rollId={fx.rollId} size={diceSize} />
      </div>
      <div className="min-h-[2.4em]">
        <BoardStatus state={s} fx={fx} />
      </div>
    </div>
  );
}
