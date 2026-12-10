import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, Briefcase, Flag, History, Pause, Play, Receipt, WifiOff } from 'lucide-react';
import { Board } from '../components/Board';
import { SquareInfoCard } from '../components/Cards';
import { Modal } from '../components/Modal';
import { CenterHUD } from '../components/game/CenterHUD';
import { QuestionPanel } from '../components/game/QuestionModal';
import { BuyOffer, DebtPanel, RentOffer } from '../components/game/OfferModals';
import { PlayersPanel } from '../components/game/PlayersPanel';
import { AssetsPanel, ActionButtons } from '../components/game/AssetsPanel';
import { ActivityLog, StatsTable, TransactionLog } from '../components/game/LogPanels';
import { Effects } from '../components/game/Effects';
import { TopBar, useClock } from '../components/game/TopBar';
import { Results } from '../components/game/Results';
import { Tutorial } from '../components/game/Tutorial';
import { useEventPlayer } from '../lib/useEventPlayer';
import { canActAs, type GameController } from '../lib/controller';
import { expectedActor } from '../../engine/engine';
import { setPrefs, usePrefs } from '../lib/prefs';
import { useNet } from '../lib/net';
import type { Action } from '../../engine/types';

type Tab = 'assets' | 'log' | 'tx' | 'stats';

export function GamePage({ controller }: { controller: GameController }) {
  const prefs = usePrefs();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const c = useMemo<GameController>(
    () => ({
      ...controller,
      dispatch: async (actor: string, action: Action) => {
        const err = await controller.dispatch(actor, action);
        if (err) {
          setErrorMsg(err);
          setTimeout(() => setErrorMsg((m) => (m === err ? null : m)), 3500);
        }
        return err;
      },
    }),
    [controller],
  );
  const s = c.state;
  const { fx, skip } = useEventPlayer(s);
  const net = useNet();
  const [tab, setTab] = useState<Tab>('assets');
  const [viewPlayer, setViewPlayer] = useState<string | null>(null);
  const [square, setSquare] = useState<number | null>(null);
  const [tutorial, setTutorial] = useState(!prefs.tutorialDone);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const { remaining } = useClock(s);

  // Pemain yang aset-nya ditampilkan
  const assetPlayer = viewPlayer ?? (c.mode === 'online' && c.me ? c.me : (s.pending?.kind === 'debt' ? s.pending.debt.debtorId : s.players[s.current].id));

  // Modal tindakan tertunda — dapat diperkecil, terbuka lagi saat fase berubah
  const pendingKey = s.pending
    ? s.pending.kind === 'question'
      ? `q${s.pending.q.id}-${s.pending.q.submitted}-${s.pending.q.result}`
      : s.pending.kind === 'debt'
        ? `d${s.pending.debt.debtorId}-${s.pending.debt.amount}-${s.debtQueue.length}`
        : `${s.pending.kind}-${'square' in s.pending ? s.pending.square : ''}`
    : null;
  const [dismissed, setDismissed] = useState<string | null>(null);
  const showPending = !!s.pending && !fx.busy && dismissed !== pendingKey && s.stage !== 'finished';
  useEffect(() => {
    if (pendingKey === null) setDismissed(null);
  }, [pendingKey]);

  const exit = () => {
    if (c.mode === 'local' || s.stage === 'finished') c.exit();
    else setConfirmExit(true);
  };

  if (s.stage === 'finished' && !fx.busy) {
    return (
      <div className="min-h-dvh bg-app grid-bg">
        <Results
          state={s}
          onHome={c.exit}
          onRematch={c.mode === 'local' ? c.rematch : c.isHost ? c.rematch : undefined}
          rematchLabel={c.mode === 'local' ? 'Main lagi dengan pemain sama' : 'Main lagi (kembali ke lobby)'}
        />
      </div>
    );
  }

  const pendingPanel = (() => {
    const p = s.pending;
    if (!p) return null;
    switch (p.kind) {
      case 'question':
        return <QuestionPanel key={p.q.id} c={c} q={p.q} />;
      case 'buyOffer':
        return <BuyOffer c={c} pend={p} />;
      case 'rentOffer':
        return <RentOffer c={c} pend={p} />;
      case 'debt':
        return <DebtPanel c={c} pend={p} />;
    }
  })();

  const actor = expectedActor(s);
  const myAction = actor && canActAs(c, actor);

  return (
    <div className="flex min-h-dvh flex-col bg-app">
      <TopBar c={c} onTutorial={() => setTutorial(true)} onExit={exit} onEndGame={() => setConfirmEnd(true)} />

      {c.mode === 'online' && net.status !== 'online' && (
        <div className="mx-3 mb-2 flex items-center justify-center gap-2 rounded-xl bg-red-500/20 px-3 py-2 text-sm text-red-100 ring-1 ring-red-400/30">
          <WifiOff size={16} /> Koneksi terputus — mencoba menyambung ulang…
        </div>
      )}
      {remaining === 0 && s.stage !== 'finished' && (
        <div className="mx-3 mb-2 flex items-center justify-center gap-2 rounded-xl bg-amber-400/20 px-3 py-2 text-sm text-amber-100 ring-1 ring-amber-300/30">
          <Flag size={16} /> Waktu habis! Permainan berakhir setelah giliran ini selesai.
        </div>
      )}

      <main className="flex-1 gap-4 px-2 pb-6 sm:px-4 lg:grid lg:grid-cols-[260px_minmax(0,1fr)_340px] xl:grid-cols-[290px_minmax(0,1fr)_380px] lg:px-5">
        <aside className="hidden lg:block" data-tour="players">
          <div className="sticky top-2 space-y-3">
            <PlayersPanel state={s} popups={fx.popups} room={c.room} me={c.me} onSelect={(id) => (setViewPlayer(id), setTab('assets'))} />
          </div>
        </aside>

        <section className="min-w-0">
          <div className="mx-auto w-full max-w-[min(100%,calc(100dvh-84px))] p-[1.6%]" data-tour="board">
            <Board
              state={s}
              positions={fx.positions}
              activePlayerId={s.stage === 'initialRoll' ? null : s.players[s.current].id}
              highlight={fx.flashTile}
              onTileClick={(i) => setSquare(i)}
              center={<CenterHUD c={c} fx={fx} onOpenPending={() => setDismissed(null)} />}
            />
          </div>
          {myAction && c.mode === 'online' && !s.pending && s.stage !== 'initialRoll' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 text-center text-sm font-semibold text-brand-200 lg:hidden">
              Giliranmu!
            </motion.div>
          )}
          <div className="mt-4 lg:hidden" data-tour="players">
            <PlayersPanel state={s} popups={fx.popups} room={c.room} me={c.me} compact onSelect={(id) => (setViewPlayer(id), setTab('assets'))} />
          </div>
        </section>

        <aside className="mt-4 lg:mt-0" data-tour="side">
          <div className="sticky top-2 flex max-h-[calc(100dvh-80px)] min-h-[360px] flex-col rounded-3xl glass p-3">
            <div className="mb-3 grid grid-cols-4 gap-1 rounded-2xl bg-navy-950/50 p-1">
              {(
                [
                  ['assets', 'Aset', <Briefcase size={15} key="a" />],
                  ['log', 'Riwayat', <History size={15} key="b" />],
                  ['tx', 'Transaksi', <Receipt size={15} key="c" />],
                  ['stats', 'Statistik', <BarChart3 size={15} key="d" />],
                ] as const
              ).map(([k, label, icon]) => (
                <button key={k} onClick={() => setTab(k)} className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition sm:flex-row sm:justify-center sm:gap-1.5 sm:text-xs ${tab === k ? 'bg-brand-500 text-navy-950' : 'text-slate-300 hover:bg-white/8'}`}>
                  {icon}
                  {label}
                </button>
              ))}
            </div>
            {tab === 'assets' && (
              <div className="mb-2 flex gap-1.5 overflow-x-auto no-scrollbar">
                {s.players.map((p) => (
                  <button key={p.id} onClick={() => setViewPlayer(p.id)} className={`chip shrink-0 ring-1 ${assetPlayer === p.id ? 'bg-white/15 ring-white/40' : 'bg-white/5 ring-white/10'}`}>
                    <span className="size-2 rounded-full" style={{ background: p.color }} />
                    {p.name}
                  </button>
                ))}
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin pr-0.5">
              {tab === 'assets' && <AssetsPanel c={c} playerId={assetPlayer} onOpenSquare={setSquare} />}
              {tab === 'log' && <ActivityLog state={s} />}
              {tab === 'tx' && <TransactionLog state={s} />}
              {tab === 'stats' && <StatsTable state={s} />}
            </div>
          </div>
        </aside>
      </main>

      {/* Tindakan tertunda */}
      <Modal open={showPending} onClose={() => setDismissed(pendingKey)} label="Tindakan permainan" wide={s.pending?.kind === 'question'}>
        <div className="rounded-t-3xl sm:rounded-3xl bg-navy-900 p-4 ring-1 ring-white/10 sm:p-6">{pendingPanel}</div>
      </Modal>

      {/* Info petak */}
      <Modal open={square !== null && !showPending} onClose={() => setSquare(null)} label="Informasi petak">
        {square !== null && (
          <div className="space-y-3 bg-navy-900 p-3 sm:rounded-3xl">
            <SquareInfoCard square={square} state={s} />
            {s.properties[square]?.owner && canActAs(c, s.properties[square].owner) && (
              <div className="rounded-2xl bg-white/5 p-3">
                <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Kelola petak</div>
                <ActionButtons c={c} actor={s.properties[square].owner!} square={square} />
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Konfirmasi akhiri permainan */}
      <Modal open={confirmEnd} onClose={() => setConfirmEnd(false)} label="Akhiri permainan">
        <div className="rounded-t-3xl bg-navy-900 p-6 ring-1 ring-white/10 sm:rounded-3xl">
          <h3 className="font-display text-xl font-bold">Akhiri permainan sekarang?</h3>
          <p className="mt-2 text-sm text-slate-300">Pemenang ditentukan dari total kekayaan (koin + harga petak + modul + sertifikat). Jika sama, jawaban benar terbanyak menang.</p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button className="btn-ghost" onClick={() => setConfirmEnd(false)}>
              Batal
            </button>
            <button
              className="btn-danger"
              onClick={() => {
                setConfirmEnd(false);
                c.dispatch(c.me ?? s.players.find((p) => !p.bankrupt)!.id, { type: 'END_GAME' });
              }}
            >
              <Flag size={18} /> Akhiri
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={confirmExit} onClose={() => setConfirmExit(false)} label="Keluar">
        <div className="rounded-t-3xl bg-navy-900 p-6 ring-1 ring-white/10 sm:rounded-3xl">
          <h3 className="font-display text-xl font-bold">Keluar dari room?</h3>
          <p className="mt-2 text-sm text-slate-300">Jika keluar saat permainan berlangsung, kamu dianggap menyerah dan seluruh asetmu kembali ke bank. Menutup tab saja tidak membuatmu keluar — kamu dapat kembali dengan membuka situs ini lagi.</p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button className="btn-ghost" onClick={() => setConfirmExit(false)}>
              Tetap bermain
            </button>
            <button className="btn-danger" onClick={() => (setConfirmExit(false), c.exit())}>
              Keluar
            </button>
          </div>
        </div>
      </Modal>

      {/* Jeda */}
      <AnimatePresence>
        {s.paused && (
          <motion.div className="fixed inset-0 z-[55] grid place-items-center bg-navy-950/80 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="text-center">
              <div className="mx-auto grid size-20 place-items-center rounded-full bg-white/10 ring-1 ring-white/20">
                <Pause size={36} />
              </div>
              <h2 className="mt-4 font-display text-3xl font-extrabold">Permainan dijeda</h2>
              <p className="mt-1 text-slate-400">Timer berhenti selama jeda.</p>
              {(c.mode === 'local' || c.isHost) ? (
                <button className="btn-primary mt-6" onClick={() => c.dispatch(c.me ?? s.players.find((p) => !p.bankrupt)!.id, { type: 'RESUME' })}>
                  <Play size={18} /> Lanjutkan
                </button>
              ) : (
                <p className="mt-6 text-sm text-slate-300">Menunggu host melanjutkan permainan…</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Effects fx={fx} state={s} onSkip={skip} />

      <AnimatePresence>
        {errorMsg && (
          <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} className="fixed inset-x-0 bottom-5 z-[95] mx-auto w-fit max-w-[90vw] rounded-2xl bg-red-500 px-4 py-2.5 text-sm font-semibold text-white shadow-2xl">
            {errorMsg}
          </motion.div>
        )}
      </AnimatePresence>

      <Tutorial
        open={tutorial}
        onClose={() => {
          setTutorial(false);
          setPrefs({ tutorialDone: true });
        }}
      />
    </div>
  );
}
