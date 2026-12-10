import { AnimatePresence, motion, useSpring, useTransform } from 'motion/react';
import { useEffect } from 'react';
import { Check, Crown, ShieldAlert, Ticket, WifiOff, X, Moon } from 'lucide-react';
import type { GameState, PlayerState } from '../../../engine/types';
import { ownedBy, expectedActor } from '../../../engine/engine';
import { PawnToken, Coin } from '../Brand';
import type { MoneyPopup } from '../../lib/useEventPlayer';
import type { RoomView } from '../../../shared/protocol';

export function Avatar({ p, size = 36 }: { p: Pick<PlayerState, 'avatar' | 'color'>; size?: number }) {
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

export function PlayerCard({
  p,
  state,
  active,
  acting,
  popups,
  online,
  isHost,
  isMe,
  compact = false,
  onClick,
}: {
  p: PlayerState;
  state: GameState;
  active: boolean;
  acting: boolean;
  popups: MoneyPopup[];
  online?: boolean;
  isHost?: boolean;
  isMe?: boolean;
  compact?: boolean;
  onClick?: () => void;
}) {
  const props = ownedBy(state, p.id).length;
  return (
    <button
      onClick={onClick}
      className={`relative w-full overflow-visible rounded-2xl text-left transition ${compact ? 'p-2.5' : 'p-3'} ${
        active ? 'bg-white/12 ring-2' : 'bg-white/5 ring-1 ring-white/10 hover:bg-white/8'
      } ${p.bankrupt ? 'opacity-45' : ''}`}
      style={active ? ({ '--tw-ring-color': p.color, boxShadow: `0 0 30px -10px ${p.color}` } as React.CSSProperties) : undefined}
    >
      <div className="flex items-center gap-2.5">
        <div className="relative">
          <Avatar p={p} size={compact ? 34 : 40} />
          <div className="absolute -bottom-1 -right-1">
            <PawnToken pawn={p.pawn} color={p.color} size={compact ? 16 : 18} />
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className={`truncate font-semibold ${compact ? 'text-sm' : ''}`}>{p.name}</span>
            {isMe && <span className="chip bg-brand-400/20 px-1.5 py-0 text-[10px] text-brand-200">Kamu</span>}
            {isHost && <Crown size={13} className="shrink-0 text-amber-300" aria-label="Host" />}
            {online === false && <WifiOff size={13} className="shrink-0 text-red-300" aria-label="Terputus" />}
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-[15px] font-bold text-amber-200">
            <Coin size={15} />
            <AnimatedNumber value={p.coins} />
          </div>
        </div>
        {acting && !p.bankrupt && (
          <span className="relative flex size-3 shrink-0" title="Sedang bertindak">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-70" style={{ background: p.color }} />
            <span className="relative inline-flex size-3 rounded-full" style={{ background: p.color }} />
          </span>
        )}
      </div>
      {!compact && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
          <span className="chip bg-white/8 text-slate-300">{props} petak</span>
          <span className="chip bg-green-500/15 text-green-300">
            <Check size={11} /> {p.stats.correct}
          </span>
          <span className="chip bg-red-500/15 text-red-300">
            <X size={11} /> {p.stats.wrong}
          </span>
          {p.inIsolation && (
            <span className="chip bg-amber-400/20 text-amber-200">
              <ShieldAlert size={11} /> Isolasi {p.isolationTurns}/3
            </span>
          )}
          {p.hasFreeIsolationCard && (
            <span className="chip bg-blue-400/20 text-blue-200">
              <Ticket size={11} /> Bebas Isolasi
            </span>
          )}
          {p.skipTurns > 0 && (
            <span className="chip bg-slate-400/20 text-slate-200">
              <Moon size={11} /> Lewati giliran
            </span>
          )}
          {p.bankrupt && <span className="chip bg-red-600/30 text-red-200">Bangkrut</span>}
        </div>
      )}
      <AnimatePresence>
        {popups
          .filter((x) => x.playerId === p.id)
          .map((x) => (
            <motion.div
              key={x.id}
              initial={{ opacity: 0, y: 6, scale: 0.8 }}
              animate={{ opacity: 1, y: -22, scale: 1 }}
              exit={{ opacity: 0, y: -40 }}
              transition={{ duration: 0.6 }}
              className={`pointer-events-none absolute right-3 top-1 z-20 rounded-full px-2 py-0.5 text-sm font-extrabold shadow-lg ${x.delta > 0 ? 'bg-green-400 text-green-950' : 'bg-red-400 text-red-950'}`}
            >
              {x.delta > 0 ? '+' : '−'}
              {Math.abs(x.delta).toLocaleString('id-ID')}
            </motion.div>
          ))}
      </AnimatePresence>
    </button>
  );
}

export function PlayersPanel({
  state,
  popups,
  room,
  me,
  compact = false,
  onSelect,
}: {
  state: GameState;
  popups: MoneyPopup[];
  room?: RoomView;
  me?: string | null;
  compact?: boolean;
  onSelect?: (id: string) => void;
}) {
  const acting = expectedActor(state);
  const current = state.players[state.current]?.id;
  return (
    <div className={compact ? 'flex gap-2 overflow-x-auto no-scrollbar pb-1' : 'space-y-2'}>
      {state.players.map((p) => {
        const m = room?.members.find((x) => x.id === p.id);
        return (
          <div key={p.id} className={compact ? 'w-[150px] shrink-0' : ''}>
            <PlayerCard
              p={p}
              state={state}
              active={state.stage !== 'initialRoll' && state.stage !== 'finished' && current === p.id}
              acting={acting === p.id}
              popups={popups}
              online={room ? !!m?.connected : undefined}
              isHost={room ? room.hostId === p.id : undefined}
              isMe={me === p.id}
              compact={compact}
              onClick={() => onSelect?.(p.id)}
            />
          </div>
        );
      })}
    </div>
  );
}
