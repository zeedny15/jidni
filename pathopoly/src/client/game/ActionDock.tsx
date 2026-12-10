import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, Briefcase, ClipboardList, Coins, Dices, Eye, Hourglass, Receipt, RotateCw, ShieldAlert, SkipForward, Ticket, History } from 'lucide-react';
import type { Action, GameState } from '../../engine/types';
import { expectedActor } from '../../engine/engine';
import { RULES } from '../../engine/data';
import { canActAs, type GameController } from '../lib/controller';
import type { FxState } from '../lib/useEventPlayer';
import { sfx } from '../lib/sound';
import { HeroAvatar, HeroImage } from '../ui/HeroAvatar';
import { heroOf } from '../lib/heroes';

export type DrawerTab = 'assets' | 'log' | 'tx' | 'stats';

const LOG_COLOR: Record<string, string> = {
  info: '#64748b',
  money: '#f5b83d',
  good: '#4ade80',
  bad: '#f87171',
  turn: '#2dd4bf',
  learn: '#38bdf8',
};

/** Potret hero pemain yang sedang mendapat giliran */
export function TurnHero({ state: s }: { state: GameState }) {
  const cur = s.players[s.current];
  const initial = s.stage === 'initialRoll';
  const h = heroOf(cur.pawn);
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden rounded-2xl ring-1 ring-white/10" style={{ background: initial ? 'linear-gradient(180deg,#0f2a40,#071827)' : `linear-gradient(180deg, color-mix(in oklab, ${cur.color} 45%, #071827), #071827 85%)` }}>
      <div className="absolute inset-0 hex-bg opacity-50" />
      {!initial && <div className="absolute bottom-[8%] left-1/2 h-[30%] w-[70%] -translate-x-1/2 rounded-[50%] opacity-60 blur-2xl" style={{ background: cur.color }} />}
      <AnimatePresence mode="popLayout">
        {initial ? (
          <motion.div key="order" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 flex items-end justify-center gap-[-10px] px-2 pb-8">
            {s.players.map((p, i) => (
              <div key={p.id} className="relative -mx-3 h-[78%] flex-1" style={{ zIndex: 10 - Math.abs(i - (s.players.length - 1) / 2) }}>
                <HeroImage pawn={p.pawn} full className="absolute inset-0 h-full w-full object-bottom drop-shadow-[0_8px_10px_#000c]" />
              </div>
            ))}
          </motion.div>
        ) : (
          <motion.div key={cur.id} initial={{ x: 50, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -50, opacity: 0 }} transition={{ type: 'spring', stiffness: 240, damping: 24 }} className="absolute inset-x-0 bottom-7 top-2">
            <motion.div animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 2.6, ease: 'easeInOut' }} className="h-full w-full">
              <HeroImage pawn={cur.pawn} full className="h-full w-full object-bottom drop-shadow-[0_10px_14px_#000c]" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#071827] via-[#071827cc] to-transparent px-2.5 pb-1.5 pt-5">
        <div className="truncate font-game text-[15px] font-black uppercase italic leading-tight text-white">{initial ? 'Penentuan urutan' : cur.name}</div>
        <div className="truncate font-game text-[10.5px] font-bold uppercase tracking-wider" style={{ color: initial ? '#99f6e4' : `color-mix(in oklab, ${h.color} 60%, white)` }}>
          {initial ? 'Lempar tertinggi memulai' : `${h.name} · giliran ke-${s.turnNumber}`}
        </div>
      </div>
    </div>
  );
}

/** Umpan aktivitas singkat (4–5 kejadian terakhir) */
export function MiniFeed({ state, onMore }: { state: GameState; onMore: () => void }) {
  const items = state.log.slice(-3);
  return (
    <button onClick={onMore} className="group relative flex h-[92px] shrink-0 flex-col justify-end gap-1 overflow-hidden rounded-xl bg-navy-950/45 p-2 text-left ring-1 ring-white/8" aria-label="Riwayat aktivitas" data-tour="side">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-[#06182a] to-transparent" />
      <AnimatePresence initial={false}>
        {items.map((l) => (
          <motion.div
            key={l.seq}
            layout
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
            className={`line-clamp-2 border-l-2 pl-2 text-[11.5px] leading-snug ${l.kind === 'turn' ? 'font-bold text-brand-100' : 'text-slate-300'}`}
            style={{ borderColor: LOG_COLOR[l.kind] }}
          >
            {l.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </button>
  );
}

export function DrawerButtons({ onOpen }: { onOpen: (t: DrawerTab) => void }) {
  const items: [DrawerTab, string, React.ReactNode][] = [
    ['assets', 'Aset', <Briefcase size={18} key="a" />],
    ['log', 'Riwayat', <History size={18} key="b" />],
    ['tx', 'Transaksi', <Receipt size={18} key="c" />],
    ['stats', 'Statistik', <BarChart3 size={18} key="d" />],
  ];
  return (
    <div className="grid grid-cols-4 gap-1">
      {items.map(([k, label, icon]) => (
        <button
          key={k}
          onClick={() => (sfx.whoosh(), onOpen(k))}
          className="press flex flex-col items-center gap-0.5 rounded-xl bg-white/[0.06] py-1.5 text-slate-200 ring-1 ring-inset ring-white/10 hover:bg-white/[0.12] hover:text-white"
          data-testid={`drawer-${k}`}
        >
          {icon}
          <span className="font-game text-[10.5px] font-bold">{label}</span>
        </button>
      ))}
    </div>
  );
}

/** Tombol aksi utama + pilihan Ruang Isolasi, di pojok kanan bawah (zona ibu jari) */
export function ActionDock({ c, fx, onOpenPending, pendingHidden }: { c: GameController; fx: FxState; onOpenPending: () => void; pendingHidden: boolean }) {
  const s = c.state;
  const [busy, setBusy] = useState(false);
  const cur = s.players[s.current];
  const actor = expectedActor(s);
  const lock = busy || fx.busy || s.paused;

  const run = async (who: string, a: Action) => {
    setBusy(true);
    sfx.unlock();
    sfx.click();
    await c.dispatch(who, a);
    setBusy(false);
  };

  type Primary = { label: string; sub?: string; icon: React.ReactNode; tone: 'teal' | 'gold'; onClick: () => void; who?: string } | null;
  let primary: Primary = null;
  let wait: string | null = null;
  let iso = false;

  if (s.stage === 'initialRoll') {
    const roller = c.mode === 'local' ? actor : c.me && c.me in s.orderRolls && s.orderRolls[c.me] == null ? c.me : null;
    const rp = roller ? s.players.find((p) => p.id === roller) : null;
    if (rp) primary = { label: 'LEMPAR', sub: c.mode === 'local' ? rp.name : 'Urutan main', icon: <Dices />, tone: 'teal', onClick: () => run(rp.id, { type: 'ROLL_ORDER' }), who: rp.id };
    else wait = 'Menunggu pemain lain melempar…';
  } else if (s.stage === 'finished') {
    wait = 'Permainan selesai';
  } else if (s.pending) {
    const mine = canActAs(c, actor);
    if (pendingHidden) primary = { label: mine ? 'BUKA' : 'LIHAT', sub: mine ? 'Tindakanmu' : 'Tindakan pemain', icon: mine ? <ClipboardList /> : <Eye />, tone: 'gold', onClick: onOpenPending, who: actor ?? undefined };
    else wait = mine ? 'Selesaikan kartu di layar' : `Menunggu ${s.players.find((p) => p.id === actor)?.name ?? ''}…`;
  } else if (canActAs(c, cur.id)) {
    if (s.stage === 'preRoll' && cur.inIsolation) iso = true;
    else if (s.stage === 'preRoll') primary = { label: 'LEMPAR', sub: 'Dadu', icon: <Dices />, tone: 'teal', onClick: () => run(cur.id, { type: 'ROLL' }), who: cur.id };
    else if (s.stage === 'postRoll')
      primary = s.canRollAgain
        ? { label: 'LAGI!', sub: 'Dadu kembar', icon: <RotateCw />, tone: 'gold', onClick: () => run(cur.id, { type: 'ROLL' }), who: cur.id }
        : { label: 'SELESAI', sub: 'Akhiri giliran', icon: <SkipForward />, tone: 'teal', onClick: () => run(cur.id, { type: 'END_TURN' }), who: cur.id };
  } else {
    wait = `Menunggu ${cur.name}…`;
  }

  // Spasi / Enter = tombol utama
  const primaryRef = useRef(primary);
  primaryRef.current = primary;
  const lockRef = useRef(lock);
  lockRef.current = lock;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, [role=dialog]')) return;
      if ((e.code === 'Space' || e.key === 'Enter') && primaryRef.current && !lockRef.current) {
        e.preventDefault();
        primaryRef.current.onClick();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const whoP = primary?.who ? s.players.find((p) => p.id === primary!.who) : null;

  return (
    <div data-tour="action" className="relative">
      <AnimatePresence mode="wait" initial={false}>
        {iso ? (
          <motion.div key="iso" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="space-y-1.5">
            <div className="flex items-center gap-1.5 rounded-lg bg-amber-400/15 px-2 py-1 font-game text-[12px] font-bold text-amber-100 ring-1 ring-amber-300/30">
              <ShieldAlert size={14} /> Isolasi · giliran {cur.isolationTurns + 1}/{RULES.isolationMaxTurns}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <IsoBtn disabled={lock || cur.coins < RULES.isolationFee} onClick={() => run(cur.id, { type: 'ISO_PAY' })} icon={<Coins size={17} />} label="Bayar 50" testId="iso-pay" />
              <IsoBtn disabled={lock || !cur.hasFreeIsolationCard} onClick={() => run(cur.id, { type: 'ISO_USE_CARD' })} icon={<Ticket size={17} />} label="Kartu Bebas" testId="iso-card" />
              <IsoBtn disabled={lock} onClick={() => run(cur.id, { type: 'ISO_ANSWER' })} icon={<ClipboardList size={17} />} label="Jawab kasus" testId="iso-answer" />
              <IsoBtn disabled={lock} onClick={() => run(cur.id, { type: 'ROLL' })} icon={<Dices size={17} />} label="Cari kembar" testId="iso-roll" tone="teal" />
            </div>
          </motion.div>
        ) : primary ? (
          <motion.button
            key={primary.label + (primary.who ?? '')}
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            whileTap={{ scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 520, damping: 26, mass: 0.7 }}
            disabled={lock}
            onClick={primary.onClick}
            data-testid="primary-action"
            data-tour={primary.label === 'LEMPAR' && s.stage === 'preRoll' ? 'roll' : primary.label === 'SELESAI' ? 'end' : undefined}
            className={`clip-hud shine group relative flex h-[86px] w-full items-center gap-3 overflow-hidden pl-3 pr-4 text-left transition-[filter,box-shadow] duration-200 disabled:saturate-50 ${
              primary.tone === 'gold'
                ? 'bg-[linear-gradient(180deg,#ffe28a,#f5b83d_55%,#d97f0e)] text-navy-950 shadow-[inset_0_1px_0_#fff,inset_0_-4px_0_#a8650a]'
                : 'bg-[linear-gradient(180deg,#7af3e0,#14b8a6_55%,#0b7f74)] text-navy-950 shadow-[inset_0_1px_0_#fff,inset_0_-4px_0_#0b6f66]'
            }`}
          >
            {!lock && <span className="pointer-events-none absolute inset-0 animate-[glow-pulse_1.6s_ease-in-out_infinite] bg-white/15" />}
            <span className="relative grid size-14 shrink-0 place-items-center rounded-2xl bg-navy-950/85 text-white shadow-inner [&_svg]:size-8">
              {whoP && c.mode === 'local' && (
                <span className="absolute -bottom-1.5 -right-1.5 z-10">
                  <HeroAvatar pawn={whoP.pawn} color={whoP.color} size={26} />
                </span>
              )}
              {lock && fx.rolling ? (
                <motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.6, ease: 'linear' }}>
                  <Dices />
                </motion.span>
              ) : (
                primary.icon
              )}
            </span>
            <span className="relative min-w-0">
              <span className="block font-game text-[28px] font-black italic leading-none tracking-tight">{primary.label}</span>
              {primary.sub && <span className="mt-1 block truncate font-game text-[12px] font-bold uppercase tracking-wider opacity-75">{primary.sub}</span>}
            </span>
          </motion.button>
        ) : (
          <motion.div key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="clip-hud flex h-[86px] items-center justify-center gap-2.5 bg-white/[0.05] px-3 text-center ring-1 ring-inset ring-white/10">
            <motion.span animate={{ rotate: [0, 180, 180, 360] }} transition={{ duration: 2.4, repeat: Infinity }} className="text-brand-300">
              <Hourglass size={20} />
            </motion.span>
            <span className="font-game text-[13px] font-bold text-slate-300">{wait}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function IsoBtn({ onClick, disabled, icon, label, tone, testId }: { onClick: () => void; disabled?: boolean; icon: React.ReactNode; label: string; tone?: 'teal'; testId?: string }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      data-testid={testId}
      className={`press clip-hud-sm flex h-[46px] items-center justify-center gap-1.5 px-1 font-game text-[12.5px] font-bold disabled:opacity-35 ${
        tone === 'teal' ? 'bg-[linear-gradient(180deg,#7af3e0,#14b8a6)] text-navy-950' : 'bg-white/[0.08] text-white ring-1 ring-inset ring-white/15 hover:bg-white/15'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
