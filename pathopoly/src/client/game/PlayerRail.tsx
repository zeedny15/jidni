import { AnimatePresence, motion } from 'motion/react';
import { Check, Crown, Home, Moon, ShieldAlert, Ticket, WifiOff, X } from 'lucide-react';
import type { GameState, PlayerState } from '../../engine/types';
import { expectedActor, ownedBy, wealthOf } from '../../engine/engine';
import { BOARD } from '../../engine/board';
import { GROUPS } from '../../engine/data';
import type { MoneyPopup } from '../lib/useEventPlayer';
import type { RoomView } from '../../shared/protocol';
import { Coin } from '../components/Brand';
import { AnimatedNumber } from '../components/game/PlayersPanel';
import { HeroAvatar } from '../ui/HeroAvatar';
import { heroOf } from '../lib/heroes';

/** Kolom pemain di sisi kiri layar permainan */
export function PlayerRail({ state, popups, room, me, onSelect, selected }: { state: GameState; popups: MoneyPopup[]; room?: RoomView; me?: string | null; onSelect: (id: string) => void; selected?: string | null }) {
  const acting = expectedActor(state);
  const current = state.players[state.current]?.id;
  const n = state.players.length;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5" data-tour="players">
      {state.players.map((p) => {
        const m = room?.members.find((x) => x.id === p.id);
        return (
          <PlayerPlate
            key={p.id}
            p={p}
            state={state}
            dense={n >= 5}
            active={state.stage !== 'initialRoll' && state.stage !== 'finished' && current === p.id}
            acting={acting === p.id}
            popups={popups.filter((x) => x.playerId === p.id)}
            online={room ? !!m?.connected : undefined}
            isHost={room ? room.hostId === p.id : undefined}
            isMe={me === p.id}
            selected={selected === p.id}
            onClick={() => onSelect(p.id)}
          />
        );
      })}
    </div>
  );
}

function PlayerPlate({
  p,
  state,
  active,
  acting,
  popups,
  online,
  isHost,
  isMe,
  dense,
  selected,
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
  dense: boolean;
  selected: boolean;
  onClick: () => void;
}) {
  const owned = ownedBy(state, p.id);
  const hero = heroOf(p.pawn);
  const groups = [...new Set(owned.map((i) => BOARD[i].group).filter(Boolean))] as (keyof typeof GROUPS)[];
  return (
    <motion.button
      layout
      onClick={onClick}
      animate={{ x: active ? 6 : 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      className={`group relative flex min-h-0 w-full flex-1 items-center gap-2.5 overflow-visible rounded-xl pl-2 pr-2.5 text-left ${dense ? 'max-h-[86px] py-1' : 'max-h-[104px] py-1.5'} ${p.bankrupt ? 'opacity-40 grayscale' : ''}`}
      style={{
        background: active ? `linear-gradient(90deg, color-mix(in oklab, ${p.color} 38%, #071a2c), #0a1f33ee)` : 'linear-gradient(90deg, #0c2236ee, #08192bdd)',
        ['--glow' as string]: p.color,
        animation: active ? 'turn-glow 1.8s ease-in-out infinite' : undefined,
        boxShadow: active ? undefined : selected ? `0 0 0 1.5px ${p.color}` : '0 0 0 1px #ffffff14',
      }}
      aria-label={`${p.name}, ${p.coins} koin`}
    >
      {/* garis warna pemain */}
      <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-full" style={{ background: p.color }} />
      <div className="relative">
        <HeroAvatar pawn={p.pawn} size={dense ? 38 : 46} color={p.color} active={active} />
        {acting && !p.bankrupt && (
          <span className="absolute -right-0.5 -top-0.5 flex size-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75" style={{ background: p.color }} />
            <span className="relative inline-flex size-3 rounded-full ring-2 ring-navy-950" style={{ background: p.color }} />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1">
          <span className="truncate font-game text-[14px] font-extrabold leading-tight">{p.name}</span>
          {isMe && <span className="rounded bg-white px-1 font-game text-[9px] font-black text-navy-950">KAMU</span>}
          {isHost && <Crown size={12} className="shrink-0 text-amber-300" aria-label="Host" />}
          {online === false && <WifiOff size={12} className="shrink-0 text-red-300" aria-label="Terputus" />}
        </div>
        <div className="flex items-center gap-1.5 font-game text-[16px] font-black leading-tight text-amber-200">
          <Coin size={15} />
          <AnimatedNumber value={p.coins} />
        </div>
        <div className="mt-0.5 flex items-center gap-1 text-[10.5px] font-bold text-slate-300">
          <span className="flex items-center gap-0.5" title="Petak dimiliki">
            <Home size={11} className="text-slate-400" />
            {owned.length}
          </span>
          <span className="flex items-center gap-0.5 text-green-300" title="Jawaban benar">
            <Check size={11} strokeWidth={3} />
            {p.stats.correct}
          </span>
          <span className="flex items-center gap-0.5 text-red-300" title="Jawaban salah">
            <X size={11} strokeWidth={3} />
            {p.stats.wrong}
          </span>
          {p.inIsolation && (
            <span className="flex items-center gap-0.5 rounded bg-amber-400/25 px-1 text-amber-100" title="Di Ruang Isolasi">
              <ShieldAlert size={10} />
              {p.isolationTurns}/3
            </span>
          )}
          {p.hasFreeIsolationCard && <Ticket size={12} className="text-sky-300" aria-label="Kartu Bebas Isolasi" />}
          {p.skipTurns > 0 && <Moon size={11} className="text-slate-300" aria-label="Lewati giliran" />}
          {p.bankrupt && <span className="rounded bg-red-600/40 px-1 text-red-100">BANGKRUT</span>}
        </div>
        {!dense && groups.length > 0 && (
          <div className="mt-1 flex gap-[3px]">
            {groups.map((g) => (
              <span key={g} className="h-1.5 w-3 rounded-full" style={{ background: GROUPS[g].color }} title={GROUPS[g].name} />
            ))}
          </div>
        )}
      </div>
      {active && (
        <span className="absolute -right-1 top-1 rounded-l-md rounded-r-sm px-1.5 py-[1px] font-game text-[9px] font-black tracking-wider text-navy-950" style={{ background: hero.color }}>
          GILIRAN
        </span>
      )}
      <AnimatePresence>
        {popups.map((x) => (
          <motion.div
            key={x.id}
            initial={{ opacity: 0, y: 8, scale: 0.6 }}
            animate={{ opacity: 1, y: -18, scale: 1 }}
            exit={{ opacity: 0, y: -34 }}
            transition={{ duration: 0.6 }}
            className={`pointer-events-none absolute right-2 top-1 z-20 rounded-full px-2 py-0.5 font-game text-[15px] font-black shadow-lg ${x.delta > 0 ? 'bg-green-400 text-green-950 shadow-green-400/50' : 'bg-red-400 text-red-950 shadow-red-400/50'}`}
          >
            {x.delta > 0 ? '+' : '−'}
            {Math.abs(x.delta).toLocaleString('id-ID')}
          </motion.div>
        ))}
      </AnimatePresence>
      <span className="sr-only">Kekayaan {wealthOf(state, p.id).wealth}</span>
    </motion.button>
  );
}
