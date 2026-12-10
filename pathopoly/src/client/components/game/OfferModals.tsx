import { useState } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, BookOpen, HandCoins, ShoppingCart, Skull, Wallet } from 'lucide-react';
import { BOARD, OWNABLE_INDICES } from '../../../engine/board';
import { halfRent, liquidationValue } from '../../../engine/engine';
import type { Pending } from '../../../engine/types';
import { SquareInfoCard } from '../Cards';
import { Coin, Money } from '../Brand';
import { canActAs, type GameController } from '../../lib/controller';
import { sfx } from '../../lib/sound';
import { Avatar } from './PlayersPanel';
import { ActionButtons } from './AssetsPanel';
import { Waiting } from './QuestionModal';

function useAct(c: GameController) {
  const [busy, setBusy] = useState(false);
  const run = async (actor: string, a: Parameters<GameController['dispatch']>[1]) => {
    setBusy(true);
    sfx.click();
    await c.dispatch(actor, a);
    setBusy(false);
  };
  return { busy, run };
}

export function BuyOffer({ c, pend }: { c: GameController; pend: Extract<Pending, { kind: 'buyOffer' }> }) {
  const s = c.state;
  const p = s.players.find((x) => x.id === pend.playerId)!;
  const sq = BOARD[pend.square];
  const { busy, run } = useAct(c);
  const mine = canActAs(c, p.id);
  const short = p.coins < sq.price!;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-5">
      <motion.div initial={{ rotate: -4, y: 20, opacity: 0 }} animate={{ rotate: 0, y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 20 }}>
        <SquareInfoCard square={pend.square} state={s} />
      </motion.div>
      <div className="min-w-0 space-y-4 pt-8">
      <div className="flex items-center gap-3 pl-1">
        <Avatar p={p} size={40} />
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-brand-300">Tawaran pembelian</div>
          <div className="font-display text-lg font-bold">{p.name}</div>
        </div>
        <div className="ml-auto text-right text-sm">
          <div className="text-slate-400">Koin</div>
          <Money value={p.coins} className="font-bold text-amber-200" />
        </div>
      </div>
      <div className="rounded-2xl bg-white/[0.05] p-3 text-center ring-1 ring-white/10">
        <div className="font-game text-[12px] font-bold uppercase tracking-[0.16em] text-brand-200/80">Harga beli</div>
        <div className="mt-0.5 flex items-center justify-center gap-2 font-game text-[34px] font-black text-amber-200">
          <Coin size={28} /> {sq.price}
        </div>
      </div>
      {mine ? (
        <>
          {short && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-400/10 p-3 text-[13px] text-amber-100 ring-1 ring-amber-300/30">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" /> Koin belum cukup. Kamu dapat menggadaikan petak lain di panel Aset terlebih dahulu.
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-ghost" disabled={busy} onClick={() => run(p.id, { type: 'DECLINE_BUY' })} data-testid="decline-buy">
              Lewati
            </button>
            <button className="btn-gold" disabled={busy || short} onClick={() => run(p.id, { type: 'BUY' })} data-testid="buy">
              <ShoppingCart size={18} /> Beli <Coin size={16} /> {sq.price}
            </button>
          </div>
        </>
      ) : (
        <Waiting text={`${p.name} sedang memutuskan membeli ${sq.name}…`} />
      )}
      </div>
    </div>
  );
}

export function RentOffer({ c, pend }: { c: GameController; pend: Extract<Pending, { kind: 'rentOffer' }> }) {
  const s = c.state;
  const p = s.players.find((x) => x.id === pend.playerId)!;
  const owner = s.players.find((x) => x.id === pend.ownerId)!;
  const { busy, run } = useAct(c);
  const mine = canActAs(c, p.id);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-5">
      <SquareInfoCard square={pend.square} state={s} />
      <div className="min-w-0 space-y-4 pt-8">
      <div className="flex items-center gap-3 rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
        <Avatar p={p} size={38} />
        <HandCoins className="text-amber-300" />
        <Avatar p={owner} size={38} />
        <div className="min-w-0 text-sm">
          <div className="truncate font-semibold">
            {p.name} → {owner.name}
          </div>
          <div className="text-slate-400">Sewa {BOARD[pend.square].name}</div>
        </div>
        <div className="ml-auto font-display text-2xl font-extrabold text-amber-200">
          <Money value={pend.fullRent} size={20} />
        </div>
      </div>
      {mine ? (
        <div className="space-y-2">
          <button className="btn-primary w-full" disabled={busy} onClick={() => run(p.id, { type: 'RENT_ANSWER' })} data-testid="rent-answer">
            <BookOpen size={18} /> Jawab kasus klinis — benar bayar {halfRent(pend.fullRent)} saja
          </button>
          <button className="btn-ghost w-full" disabled={busy} onClick={() => run(p.id, { type: 'RENT_PAY_FULL' })} data-testid="rent-full">
            <Wallet size={18} /> Bayar penuh {pend.fullRent} koin
          </button>
        </div>
      ) : (
        <Waiting text={`${p.name} memilih: menjawab kasus atau membayar penuh…`} />
      )}
      </div>
    </div>
  );
}

export function DebtPanel({ c, pend }: { c: GameController; pend: Extract<Pending, { kind: 'debt' }> }) {
  const s = c.state;
  const d = pend.debt;
  const p = s.players.find((x) => x.id === d.debtorId)!;
  const creditor = d.creditorId ? s.players.find((x) => x.id === d.creditorId) : null;
  const { busy, run } = useAct(c);
  const mine = canActAs(c, p.id);
  const liq = liquidationValue(s, p.id);
  const canPay = p.coins >= d.amount;
  const hopeless = liq < d.amount;
  const props = OWNABLE_INDICES.filter((i) => s.properties[i].owner === p.id);
  return (
    <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-5">
      <div className="rounded-2xl bg-gradient-to-br from-red-500/25 to-red-900/20 p-4 ring-1 ring-red-400/40">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-200">
          <AlertTriangle size={15} /> Kewajiban pembayaran
        </div>
        <div className="mt-2 flex items-center gap-3">
          <Avatar p={p} size={40} />
          <div className="min-w-0 flex-1">
            <div className="font-display text-lg font-bold">{p.name}</div>
            <div className="text-sm text-red-100/80">
              {d.reason} → {creditor ? creditor.name : 'Bank'}
            </div>
          </div>
          <div className="text-right">
            <div className="font-display text-2xl font-extrabold text-white">{d.amount}</div>
            <div className="text-xs text-red-100/70">koin</div>
          </div>
        </div>
        <div className="mt-3 flex justify-between text-xs text-red-100/80">
          <span>
            Koin dimiliki: <b>{p.coins}</b>
          </span>
          <span>
            Maks. dana terkumpul: <b>{liq}</b>
          </span>
        </div>
      </div>
      <div className="min-w-0 space-y-3 pt-9">
      {mine ? (
        <>
          {!canPay && !hopeless && <p className="text-sm text-slate-300">Gadaikan petak (50% harga beli) atau jual bangunan untuk mengumpulkan koin.</p>}
          {!canPay && props.length > 0 && (
            <div className="max-h-[210px] space-y-1.5 overflow-y-auto scrollbar-thin pr-1">
              {props.map((i) => (
                <div key={i} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/5 px-3 py-2 ring-1 ring-white/10">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{BOARD[i].name}</span>
                  {s.properties[i].mortgaged ? <span className="text-xs text-red-300">tergadai</span> : <ActionButtons c={c} actor={p.id} square={i} />}
                </div>
              ))}
            </div>
          )}
          <div className="grid gap-2">
            <button className="btn-primary" disabled={busy || !canPay} onClick={() => run(p.id, { type: 'PAY_DEBT' })}>
              <Wallet size={18} /> Bayar {d.amount} koin
            </button>
            {hopeless && (
              <button className="btn-danger" disabled={busy} onClick={() => run(p.id, { type: 'DECLARE_BANKRUPTCY' })}>
                <Skull size={18} /> Nyatakan bangkrut
              </button>
            )}
          </div>
          {hopeless && <p className="text-center text-xs text-red-200/80">Seluruh aset tidak cukup untuk melunasi. Aset akan diserahkan kepada {creditor ? creditor.name : 'bank'}.</p>}
        </>
      ) : (
        <Waiting text={`${p.name} sedang mengumpulkan dana untuk membayar…`} />
      )}
      </div>
    </div>
  );
}
