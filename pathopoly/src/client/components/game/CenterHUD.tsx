import { useState } from 'react';
import { motion } from 'motion/react';
import { ClipboardPlus, Coins, Dices, RotateCw, ShieldAlert, SkipForward, Ticket } from 'lucide-react';
import { expectedActor } from '../../../engine/engine';
import { BOARD } from '../../../engine/board';
import { RULES } from '../../../engine/data';
import type { Action } from '../../../engine/types';
import { DicePair } from '../Dice';
import { Wordmark } from '../Brand';
import { canActAs, type GameController } from '../../lib/controller';
import type { FxState } from '../../lib/useEventPlayer';
import { sfx } from '../../lib/sound';
import { Avatar } from './PlayersPanel';

export function CenterHUD({ c, fx, onOpenPending }: { c: GameController; fx: FxState; onOpenPending: () => void }) {
  const s = c.state;
  const [busy, setBusy] = useState(false);
  const cur = s.players[s.current];
  const actor = expectedActor(s);
  const run = async (who: string, a: Action) => {
    setBusy(true);
    sfx.unlock();
    sfx.click();
    await c.dispatch(who, a);
    setBusy(false);
  };
  const lock = busy || fx.busy || s.paused;

  let body: React.ReactNode = null;

  if (s.stage === 'initialRoll') {
    const roller = c.mode === 'local' ? actor : c.me && c.me in s.orderRolls && s.orderRolls[c.me] == null ? c.me : null;
    const rp = roller ? s.players.find((p) => p.id === roller) : null;
    body = (
      <>
        <div className="text-center text-[max(10px,1.5cqw)] font-semibold text-navy-800">Lempar dadu — nilai tertinggi memulai</div>
        <div className="flex flex-wrap justify-center gap-1.5">
          {s.players
            .filter((p) => !p.bankrupt)
            .map((p) => (
              <span key={p.id} className="chip bg-white/80 text-navy-900 shadow-sm">
                <span className="size-2 rounded-full" style={{ background: p.color }} />
                {p.name}: <b>{p.id in s.orderRolls ? (s.orderRolls[p.id] ?? '…') : '✓'}</b>
              </span>
            ))}
        </div>
        {rp ? (
          <PrimaryButton disabled={lock} onClick={() => run(rp.id, { type: 'ROLL_ORDER' })} icon={<Dices />}>
            {c.mode === 'local' ? `${rp.name}: Lempar` : 'Lempar dadu'}
          </PrimaryButton>
        ) : (
          <WaitLine text="Menunggu pemain lain melempar…" />
        )}
      </>
    );
  } else if (s.stage === 'finished') {
    body = <div className="text-center font-display text-[max(14px,2.6cqw)] font-extrabold text-navy-900">Permainan selesai!</div>;
  } else if (s.pending) {
    const who = s.players.find((p) => p.id === actor);
    const labels: Record<string, string> = {
      question: 'Kartu Kasus Klinis',
      buyOffer: `Beli ${s.pending.kind === 'buyOffer' ? BOARD[s.pending.square].name : ''}?`,
      rentOffer: 'Bayar sewa',
      debt: 'Pelunasan kewajiban',
    };
    body = (
      <>
        <div className="text-center text-[max(10px,1.5cqw)] font-semibold text-navy-800">{labels[s.pending.kind]}</div>
        {!fx.busy && (
          <PrimaryButton onClick={onOpenPending} icon={<ClipboardPlus />} tone="gold">
            {who && canActAs(c, who.id) ? 'Buka' : 'Lihat'}
          </PrimaryButton>
        )}
      </>
    );
  } else if (canActAs(c, cur.id)) {
    if (s.stage === 'preRoll' && cur.inIsolation) {
      body = (
        <>
          <div className="flex items-center gap-1.5 text-[max(10px,1.5cqw)] font-bold text-amber-800">
            <ShieldAlert size={16} /> Ruang Isolasi · giliran {cur.isolationTurns + 1}/{RULES.isolationMaxTurns}
          </div>
          <div className="grid w-full max-w-[90%] grid-cols-2 gap-1.5 @md:gap-2">
            <SmallBtn disabled={lock || cur.coins < RULES.isolationFee} onClick={() => run(cur.id, { type: 'ISO_PAY' })} icon={<Coins size={15} />}>
              Bayar 50
            </SmallBtn>
            <SmallBtn disabled={lock || !cur.hasFreeIsolationCard} onClick={() => run(cur.id, { type: 'ISO_USE_CARD' })} icon={<Ticket size={15} />}>
              Kartu Bebas
            </SmallBtn>
            <SmallBtn disabled={lock} onClick={() => run(cur.id, { type: 'ISO_ANSWER' })} icon={<ClipboardPlus size={15} />}>
              Jawab kasus
            </SmallBtn>
            <SmallBtn disabled={lock} onClick={() => run(cur.id, { type: 'ROLL' })} icon={<Dices size={15} />}>
              Cari kembar
            </SmallBtn>
          </div>
        </>
      );
    } else if (s.stage === 'preRoll') {
      body = (
        <PrimaryButton disabled={lock} onClick={() => run(cur.id, { type: 'ROLL' })} icon={<Dices />} dataTour="roll">
          Lempar Dadu
        </PrimaryButton>
      );
    } else if (s.stage === 'postRoll') {
      body = s.canRollAgain ? (
        <PrimaryButton disabled={lock} onClick={() => run(cur.id, { type: 'ROLL' })} icon={<RotateCw />} tone="gold">
          Kembar! Lempar lagi
        </PrimaryButton>
      ) : (
        <PrimaryButton disabled={lock} onClick={() => run(cur.id, { type: 'END_TURN' })} icon={<SkipForward />} dataTour="end">
          Akhiri Giliran
        </PrimaryButton>
      );
    }
  } else {
    body = <WaitLine text={`Menunggu ${cur.name}…`} />;
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-[3%] p-[4%]">
      <div className="hidden @sm:block scale-[0.8] @2xl:scale-100">
        <Wordmark size="lg" dark />
      </div>
      {s.stage !== 'initialRoll' && s.stage !== 'finished' && (
        <motion.div key={cur.id} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="flex items-center gap-2 rounded-full bg-white/85 py-1 pl-1 pr-3 shadow-md ring-1 ring-black/5" data-tour="turn">
          <Avatar p={cur} size={26} />
          <span className="text-[max(10px,1.45cqw)] font-bold text-navy-900">Giliran {cur.name}</span>
        </motion.div>
      )}
      <div data-tour="dice" className="scale-[0.62] @sm:scale-[0.8] @xl:scale-100">
        <DicePair dice={fx.dice} rolling={fx.rolling} size={58} />
      </div>
      <div className="flex w-full flex-col items-center gap-[3%]" data-tour="action">
        {body}
      </div>
    </div>
  );
}

function PrimaryButton({ children, onClick, disabled, icon, tone = 'primary', dataTour }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; icon?: React.ReactNode; tone?: 'primary' | 'gold'; dataTour?: string }) {
  return (
    <motion.button
      whileTap={{ scale: 0.95 }}
      data-tour={dataTour}
      disabled={disabled}
      onClick={onClick}
      className={`${tone === 'gold' ? 'btn-gold' : 'btn-primary'} px-[max(14px,3cqw)] py-[max(8px,1.6cqw)] text-[max(12px,1.9cqw)] font-extrabold [&_svg]:size-[max(16px,2.4cqw)] ${!disabled ? 'animate-pulse-ring [--ring-color:#14b8a6]' : ''}`}
    >
      {icon}
      {children}
    </motion.button>
  );
}

function SmallBtn({ children, onClick, disabled, icon }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; icon?: React.ReactNode }) {
  return (
    <button disabled={disabled} onClick={onClick} className="btn bg-navy-900 px-2 py-[max(5px,1cqw)] text-[max(10px,1.45cqw)] text-white shadow-md hover:bg-navy-800 rounded-xl">
      {icon}
      {children}
    </button>
  );
}

function WaitLine({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-[max(10px,1.4cqw)] font-semibold text-navy-800 shadow-sm">
      <span className="relative flex size-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-500 opacity-60" />
        <span className="relative inline-flex size-2 rounded-full bg-brand-600" />
      </span>
      {text}
    </div>
  );
}
