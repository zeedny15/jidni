import { useEffect } from 'react';
import { motion } from 'motion/react';
import confetti from 'canvas-confetti';
import { Check, Crown, Home, RotateCcw, Skull, Timer, Trophy, X } from 'lucide-react';
import type { GameState } from '../../../engine/types';
import { ownedBy } from '../../../engine/engine';
import { Coin, PawnToken } from '../Brand';
import { Avatar } from './PlayersPanel';
import { mmss } from './TopBar';

export function Results({ state, onHome, onRematch, rematchLabel }: { state: GameState; onHome: () => void; onRematch?: () => void; rematchLabel?: string }) {
  const r = state.rankings ?? [];
  const P = (id: string) => state.players.find((p) => p.id === id)!;
  const winner = state.winnerId ? P(state.winnerId) : null;

  useEffect(() => {
    const end = Date.now() + 1800;
    const colors = ['#2dd4bf', '#f5b83d', '#ffffff', winner?.color ?? '#14b8a6'];
    const frame = () => {
      confetti({ particleCount: 4, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors, zIndex: 90 });
      confetti({ particleCount: 4, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors, zIndex: 90 });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  }, [winner?.color]);

  const podium = r.filter((x) => !x.bankrupt).slice(0, 3);
  const order = [podium[1], podium[0], podium[2]].filter(Boolean);
  const reason = state.endReason === 'timeUp' ? 'Waktu habis — pemenang ditentukan dari total kekayaan' : state.endReason === 'manual' ? 'Permainan diakhiri — pemenang ditentukan dari total kekayaan' : 'Pemain terakhir yang bertahan';

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8">
      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="text-center">
        <div className="inline-flex items-center gap-2 rounded-full bg-amber-400/15 px-4 py-1.5 text-sm font-semibold text-amber-200 ring-1 ring-amber-300/30">
          <Trophy size={16} /> Hasil Akhir
        </div>
        <h1 className="mt-4 font-display text-4xl font-extrabold sm:text-5xl">{winner ? <>{winner.name} menang!</> : 'Hasil seri!'}</h1>
        <p className="mt-2 text-slate-400">{reason}</p>
        <div className="mt-2 inline-flex items-center gap-1.5 text-sm text-slate-400">
          <Timer size={14} /> Durasi {mmss(state.clock.elapsedMs)}
        </div>
      </motion.div>

      <div className="mt-10 flex items-end justify-center gap-3 sm:gap-5">
        {order.map((row) => {
          const p = P(row.playerId);
          const h = row.rank === 1 ? 'h-40' : row.rank === 2 ? 'h-28' : 'h-20';
          return (
            <motion.div key={row.playerId} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 + (3 - row.rank) * 0.15 }} className="flex w-28 flex-col items-center sm:w-36">
              {row.rank === 1 && <Crown className="mb-1 text-amber-300" size={30} />}
              <Avatar p={p} size={row.rank === 1 ? 64 : 50} />
              <div className="mt-2 max-w-full truncate font-semibold">{p.name}</div>
              <div className="mb-2 flex items-center gap-1 text-sm font-bold text-amber-200">
                <Coin size={14} /> {row.wealth.toLocaleString('id-ID')}
              </div>
              <div className={`flex w-full ${h} items-start justify-center rounded-t-2xl pt-3 font-display text-3xl font-extrabold`} style={{ background: `linear-gradient(180deg, ${p.color}, color-mix(in oklab, ${p.color} 40%, #08182a))` }}>
                {row.rank}
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="mt-8 overflow-hidden rounded-3xl glass">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-white/5 text-left text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-3 py-3 sm:px-4">#</th>
                <th className="py-3">Pemain</th>
                <th className="hidden py-3 text-right sm:table-cell">Koin</th>
                <th className="hidden py-3 text-right sm:table-cell">Petak</th>
                <th className="hidden py-3 text-right sm:table-cell">Modul</th>
                <th className="hidden py-3 text-right sm:table-cell">Sertifikat</th>
                <th className="py-3 text-right">Total</th>
                <th className="px-3 py-3 text-center sm:px-4">Jawaban</th>
              </tr>
            </thead>
            <tbody>
              {r.map((row) => {
                const p = P(row.playerId);
                const total = row.correct + row.wrong;
                return (
                  <tr key={row.playerId} className="border-t border-white/8">
                    <td className="px-3 py-3 font-display text-lg font-extrabold sm:px-4">{row.bankrupt ? <Skull size={16} className="text-red-300" /> : row.rank}</td>
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        <PawnToken pawn={p.pawn} color={p.color} size={22} />
                        <span className="font-semibold">{p.name}</span>
                        <span className="hidden text-xs text-slate-400 sm:inline">{ownedBy(state, p.id).length} petak</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400 sm:hidden">
                        Koin {row.coins.toLocaleString('id-ID')} · Petak {row.propertyValue.toLocaleString('id-ID')}
                        {row.moduleValue > 0 && <> · Modul {row.moduleValue.toLocaleString('id-ID')}</>}
                        {row.certificateValue > 0 && <> · Sertifikat {row.certificateValue.toLocaleString('id-ID')}</>}
                      </div>
                    </td>
                    <td className="hidden py-3 text-right tabular-nums sm:table-cell">{row.coins.toLocaleString('id-ID')}</td>
                    <td className="hidden py-3 text-right tabular-nums sm:table-cell">{row.propertyValue.toLocaleString('id-ID')}</td>
                    <td className="hidden py-3 text-right tabular-nums sm:table-cell">{row.moduleValue.toLocaleString('id-ID')}</td>
                    <td className="hidden py-3 text-right tabular-nums sm:table-cell">{row.certificateValue.toLocaleString('id-ID')}</td>
                    <td className="py-3 text-right font-bold tabular-nums text-amber-200">{row.wealth.toLocaleString('id-ID')}</td>
                    <td className="px-3 py-3 sm:px-4">
                      <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs sm:gap-2">
                        <span className="chip bg-green-500/15 text-green-300">
                          <Check size={11} /> {row.correct}
                        </span>
                        <span className="chip bg-red-500/15 text-red-300">
                          <X size={11} /> {row.wrong}
                        </span>
                        <span className="text-slate-400">{total ? Math.round((row.correct / total) * 100) : 0}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-slate-500">Total kekayaan = koin + harga petak + nilai Modul Pemahaman + nilai Sertifikat Kompetensi. Kekayaan sama → jawaban benar terbanyak menang.</p>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {onRematch && (
          <button className="btn-primary" onClick={onRematch}>
            <RotateCcw size={18} /> {rematchLabel ?? 'Main lagi'}
          </button>
        )}
        <button className="btn-ghost" onClick={onHome}>
          <Home size={18} /> Beranda
        </button>
      </div>
    </div>
  );
}
