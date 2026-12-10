import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Award, Check, X } from 'lucide-react';
import type { GameState } from '../../../engine/types';
import { BOARD } from '../../../engine/board';
import { GROUPS, type GroupId } from '../../../engine/data';
import type { FxState } from '../../lib/useEventPlayer';
import { ChanceFace, FlipCard } from '../Cards';
import { OrganIcon, SquareIcon } from '../Icons';
import { Avatar } from './PlayersPanel';
import { getPrefs } from '../../lib/prefs';

function burst(colors: string[]) {
  if (getPrefs().reducedMotion) return;
  const opts = { spread: 80, ticks: 180, gravity: 0.9, scalar: 1, colors, zIndex: 80 };
  confetti({ ...opts, particleCount: 90, origin: { x: 0.3, y: 0.55 }, angle: 60 });
  confetti({ ...opts, particleCount: 90, origin: { x: 0.7, y: 0.55 }, angle: 120 });
}

export function Effects({ fx, state, onSkip }: { fx: FxState; state: GameState; onSkip: () => void }) {
  const player = (id: string) => state.players.find((p) => p.id === id)!;

  useEffect(() => {
    if (!fx.celebration) return;
    const color = fx.celebration.kind === 'group' ? GROUPS[fx.celebration.group as GroupId].color : '#f5b83d';
    burst([color, '#2dd4bf', '#ffffff', '#f5b83d']);
  }, [fx.celebration?.id]);

  const land = fx.landing ? BOARD[fx.landing.square] : null;
  const landInfo = land ? landingText(land, state) : null;

  return (
    <>
      {/* Banner mendarat di petak */}
      <AnimatePresence>
        {land && landInfo && (
          <motion.div
            key={fx.landing!.key}
            className="pointer-events-none absolute inset-x-0 top-[13%] z-[58] flex justify-center"
            initial={{ opacity: 0, y: -16, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 26 }}
          >
            <div className="clip-hud flex items-center gap-3 py-2 pl-2.5 pr-5 shadow-2xl" style={{ background: `linear-gradient(90deg, ${landInfo.color}, color-mix(in oklab, ${landInfo.color} 30%, #061325))` }}>
              <span className="grid size-10 place-items-center rounded-xl bg-white/95 text-navy-900 shadow-inner">
                <SquareIcon sq={land} className="size-6" />
              </span>
              <span>
                <span className="block font-game text-[18px] font-black uppercase italic leading-none text-white drop-shadow">{land.name}</span>
                <span className="mt-0.5 block font-game text-[12px] font-bold text-white/85">{landInfo.sub}</span>
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <div className="pointer-events-none fixed inset-x-0 top-[26%] z-[60] flex flex-col items-center gap-2 px-4">
        <AnimatePresence>
          {fx.toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: -14, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10 }}
              className={`rounded-full px-4 py-2 text-sm font-semibold shadow-xl ring-1 backdrop-blur ${
                t.tone === 'good' ? 'bg-green-500/90 text-white ring-green-300/40' : t.tone === 'bad' ? 'bg-red-500/90 text-white ring-red-300/40' : t.tone === 'money' ? 'bg-amber-400/95 text-navy-950 ring-amber-200' : 'bg-navy-800/95 text-white ring-white/15'
              }`}
            >
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Jawaban benar / salah */}
      <AnimatePresence>
        {fx.answer && (
          <motion.div key={fx.answer.key} className="pointer-events-none fixed inset-0 z-[70] grid place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div
              initial={{ scale: 0.3, rotate: -20 }}
              animate={{ scale: [0.3, 1.15, 1], rotate: 0 }}
              transition={{ duration: 0.5 }}
              className={`grid size-36 place-items-center rounded-full text-white shadow-[0_0_80px] ${fx.answer.correct ? 'bg-green-500 shadow-green-400/70' : 'bg-red-500 shadow-red-500/70'}`}
            >
              {fx.answer.correct ? <Check size={84} strokeWidth={3.2} /> : <X size={84} strokeWidth={3.2} />}
            </motion.div>
            <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="absolute mt-56 font-display text-3xl font-extrabold text-white drop-shadow-lg">
              {fx.answer.correct ? 'Benar!' : 'Belum tepat'}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Kartu kesempatan */}
      <AnimatePresence>
        {fx.chance && (
          <motion.div className="fixed inset-0 z-[65] grid place-items-center bg-navy-950/60 p-6 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onSkip}>
            <motion.div initial={{ y: 60, scale: 0.8 }} animate={{ y: 0, scale: 1 }} exit={{ y: -40, opacity: 0 }} className="w-full max-w-sm">
              <div className="mb-3 flex items-center justify-center gap-2 text-sm font-semibold text-white">
                <Avatar p={player(fx.chance.playerId)} size={26} /> {player(fx.chance.playerId).name} menarik Kartu Kesempatan
              </div>
              <ChanceFlip cardNo={fx.chance.cardNo} />
              <div className="mt-3 text-center text-xs text-slate-300">Ketuk untuk melanjutkan</div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Perayaan */}
      <AnimatePresence>
        {fx.celebration && (
          <motion.div className="fixed inset-0 z-[66] grid place-items-center bg-navy-950/55 p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onSkip}>
            <motion.div initial={{ scale: 0.6, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }} className="relative w-full max-w-sm text-center">
              {fx.celebration.kind === 'group' ? (
                <GroupCelebration group={fx.celebration.group as GroupId} name={player(fx.celebration.playerId).name} />
              ) : (
                <CertificateCelebration square={fx.celebration.square} name={player(fx.celebration.playerId).name} />
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stempel pembelian */}
      <AnimatePresence>
        {fx.stamp && (
          <motion.div key={fx.stamp.key} className="pointer-events-none fixed inset-0 z-[64] grid place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div
              initial={{ scale: 2.4, rotate: -18, opacity: 0 }}
              animate={{ scale: 1, rotate: -8, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 500, damping: 18 }}
              className="rounded-2xl border-[5px] px-6 py-3 font-display text-3xl font-extrabold uppercase tracking-wider shadow-2xl backdrop-blur-sm"
              style={{ borderColor: player(fx.stamp.playerId).color, color: '#fff', background: `color-mix(in oklab, ${player(fx.stamp.playerId).color} 70%, transparent)` }}
            >
              Dimiliki!
              <div className="font-sans text-sm font-semibold normal-case tracking-normal">
                {player(fx.stamp.playerId).name} · {BOARD[fx.stamp.square].name}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function ChanceFlip({ cardNo }: { cardNo: number }) {
  return (
    <FlipCard kind="chance" flipped={true} className="drop-shadow-2xl">
      <ChanceFace cardNo={cardNo} />
    </FlipCard>
  );
}

function GroupCelebration({ group, name }: { group: GroupId; name: string }) {
  const g = GROUPS[group];
  return (
    <div className="overflow-hidden rounded-[28px] p-[3px] shadow-2xl" style={{ background: `linear-gradient(135deg, ${g.color}, #f5b83d, ${g.color})` }}>
      <div className="rounded-[25px] bg-navy-900 px-6 py-8">
        <motion.div
          animate={{ rotate: [0, -8, 8, 0], scale: [1, 1.08, 1] }}
          transition={{ duration: 1.4, repeat: Infinity }}
          className="mx-auto grid size-24 place-items-center rounded-full text-white shadow-[0_0_60px]"
          style={{ background: g.color, boxShadow: `0 0 60px ${g.color}` }}
        >
          <OrganIcon id={g.icon} size={52} />
        </motion.div>
        <div className="mt-5 text-xs font-bold uppercase tracking-[0.25em] text-amber-300">Sistem organ dikuasai</div>
        <div className="mt-1 font-display text-3xl font-extrabold text-white">{g.name}</div>
        <p className="mt-2 text-sm text-slate-300">
          <b className="text-white">{name}</b> menguasai seluruh penyakit kelompok ini. Sewa naik menjadi 20% dan Modul Pemahaman kini dapat dibangun!
        </p>
      </div>
    </div>
  );
}

function CertificateCelebration({ square, name }: { square: number; name: string }) {
  return (
    <div className="overflow-hidden rounded-[28px] bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 p-[3px] shadow-2xl">
      <div className="rounded-[25px] bg-[radial-gradient(circle_at_50%_0%,#fff7e0,#fde9b5)] px-6 py-8 text-navy-900">
        <motion.div animate={{ rotate: [0, 360] }} transition={{ duration: 6, repeat: Infinity, ease: 'linear' }} className="mx-auto grid size-24 place-items-center rounded-full bg-gradient-to-br from-amber-300 to-amber-600 text-white shadow-xl ring-4 ring-white">
          <Award size={54} />
        </motion.div>
        <div className="mt-5 text-xs font-bold uppercase tracking-[0.25em] text-amber-700">Sertifikat Kompetensi</div>
        <div className="mt-1 font-display text-2xl font-extrabold">{BOARD[square].name}</div>
        <p className="mt-2 text-sm text-navy-800">
          Selamat, <b>{name}</b>! Empat Modul Pemahaman ditukar menjadi satu Sertifikat Kompetensi. Sewa menjadi 150% harga beli.
        </p>
      </div>
    </div>
  );
}

function landingText(sq: (typeof BOARD)[number], state: GameState): { color: string; sub: string } {
  const prop = state.properties[sq.index];
  const owner = prop?.owner ? state.players.find((p) => p.id === prop.owner) : null;
  switch (sq.type) {
    case 'disease':
      return { color: GROUPS[sq.group!].color, sub: owner ? `Milik ${owner.name}${prop.mortgaged ? ' · tergadai' : ' · bayar sewa'}` : `Belum dimiliki · ${sq.price} koin` };
    case 'lab':
      return { color: '#0284c7', sub: owner ? `Laboratorium milik ${owner.name}` : `Laboratorium · ${sq.price} koin` };
    case 'facility':
      return { color: '#4f46e5', sub: owner ? `Fasilitas milik ${owner.name}` : `Fasilitas · ${sq.price} koin` };
    case 'clinical':
      return { color: '#059669', sub: 'Ambil Kartu Kasus Klinis!' };
    case 'chance':
      return { color: '#2563eb', sub: 'Ambil Kartu Kesempatan!' };
    case 'fee':
      return { color: '#dc2626', sub: `Bayar ${sq.fee} koin ke bank` };
    case 'start':
      return { color: '#0d9488', sub: 'Terima 200 koin' };
    case 'isolation':
      return { color: '#d97706', sub: 'Hanya berkunjung' };
    case 'rest':
      return { color: '#16a34a', sub: 'Beristirahat · aman' };
    case 'goToIsolation':
      return { color: '#b91c1c', sub: 'Langsung masuk Ruang Isolasi!' };
    default:
      return { color: '#0f766e', sub: '' };
  }
}
