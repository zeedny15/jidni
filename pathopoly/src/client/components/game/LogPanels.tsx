import { useEffect, useRef } from 'react';
import { ArrowRight, Landmark } from 'lucide-react';
import type { GameState } from '../../../engine/types';

const KIND: Record<string, string> = {
  info: 'border-slate-500/40',
  money: 'border-amber-400/70',
  good: 'border-green-400/80',
  bad: 'border-red-400/80',
  turn: 'border-brand-400',
  learn: 'border-sky-400/80',
};

export function ActivityLog({ state }: { state: GameState }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: 'smooth' });
  }, [state.log.length]);
  const color = (id?: string) => state.players.find((p) => p.id === id)?.color;
  return (
    <div ref={ref} className="max-h-full space-y-1.5 overflow-y-auto scrollbar-thin pr-1">
      {state.log.slice(-120).map((l) => (
        <div key={l.seq} className={`border-l-[3px] ${KIND[l.kind]} rounded-r-lg bg-white/[0.04] py-1.5 pl-2.5 pr-2 text-[12.5px] leading-snug ${l.kind === 'turn' ? 'font-semibold text-brand-100' : l.kind === 'learn' ? 'text-sky-100' : 'text-slate-200'}`}>
          {l.playerId && <span className="mr-1.5 inline-block size-2 rounded-full align-middle" style={{ background: color(l.playerId) }} />}
          {l.text}
        </div>
      ))}
    </div>
  );
}

export function TransactionLog({ state }: { state: GameState }) {
  const name = (id: string | null) => (id ? state.players.find((p) => p.id === id)?.name ?? '?' : 'Bank');
  const color = (id: string | null) => (id ? state.players.find((p) => p.id === id)?.color : '#64748b');
  const rows = state.transactions.slice(-150).reverse();
  if (!rows.length) return <div className="p-6 text-center text-sm text-slate-400">Belum ada transaksi.</div>;
  return (
    <div className="max-h-full space-y-1 overflow-y-auto scrollbar-thin pr-1">
      {rows.map((t) => (
        <div key={t.seq} className="flex items-center gap-2 rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-[12px]">
          <span className="flex min-w-0 items-center gap-1 font-semibold">
            {t.from ? <span className="size-2 shrink-0 rounded-full" style={{ background: color(t.from) }} /> : <Landmark size={12} className="shrink-0 text-slate-400" />}
            <span className="truncate">{name(t.from)}</span>
          </span>
          <ArrowRight size={12} className="shrink-0 text-slate-500" />
          <span className="flex min-w-0 items-center gap-1 font-semibold">
            {t.to ? <span className="size-2 shrink-0 rounded-full" style={{ background: color(t.to) }} /> : <Landmark size={12} className="shrink-0 text-slate-400" />}
            <span className="truncate">{name(t.to)}</span>
          </span>
          <span className="ml-auto shrink-0 font-bold tabular-nums text-amber-200">{t.amount.toLocaleString('id-ID')}</span>
          <span className="hidden w-[38%] shrink-0 truncate text-right text-slate-400 xl:block" title={t.reason}>
            {t.reason}
          </span>
        </div>
      ))}
    </div>
  );
}

export function StatsTable({ state }: { state: GameState }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[12px]">
        <thead>
          <tr className="text-left text-slate-400">
            <th className="py-1.5 pr-2 font-semibold">Pemain</th>
            <th className="px-1 text-center font-semibold">Benar</th>
            <th className="px-1 text-center font-semibold">Salah</th>
            <th className="px-1 text-center font-semibold">Akurasi</th>
            <th className="px-1 text-right font-semibold">Sewa ↓</th>
            <th className="px-1 text-right font-semibold">Sewa ↑</th>
          </tr>
        </thead>
        <tbody>
          {state.players.map((p) => {
            const total = p.stats.correct + p.stats.wrong;
            return (
              <tr key={p.id} className="border-t border-white/8">
                <td className="py-1.5 pr-2">
                  <span className="mr-1.5 inline-block size-2 rounded-full" style={{ background: p.color }} />
                  {p.name}
                </td>
                <td className="text-center font-bold text-green-300">{p.stats.correct}</td>
                <td className="text-center font-bold text-red-300">{p.stats.wrong}</td>
                <td className="text-center">{total ? Math.round((p.stats.correct / total) * 100) + '%' : '–'}</td>
                <td className="text-right tabular-nums">{p.stats.rentReceived}</td>
                <td className="text-right tabular-nums">{p.stats.rentPaid}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
