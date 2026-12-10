import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, Briefcase, Copy, Flag, GraduationCap, History, LogOut, Pause, Play, Receipt, Settings, Timer, Volume2, VolumeX, WifiOff, X } from 'lucide-react';
import { Board } from '../components/Board';
import { SquareInfoCard } from '../components/Cards';
import { Modal } from '../components/Modal';
import { LogoMark } from '../components/Brand';
import { QuestionPanel } from '../components/game/QuestionModal';
import { BuyOffer, DebtPanel, RentOffer } from '../components/game/OfferModals';
import { AssetsPanel, ActionButtons } from '../components/game/AssetsPanel';
import { ActivityLog, StatsTable, TransactionLog } from '../components/game/LogPanels';
import { Effects } from '../components/game/Effects';
import { BoardSettings, SoundSettings, mmss, useClock } from '../components/game/Clock';
import { Tutorial } from '../components/game/Tutorial';
import { useEventPlayer } from '../lib/useEventPlayer';
import { canActAs, type GameController } from '../lib/controller';
import { setPrefs, usePrefs } from '../lib/prefs';
import { useNet } from '../lib/net';
import { sfx, syncMusic } from '../lib/sound';
import { heroOf } from '../lib/heroes';
import { recordAnswers } from '../lib/profile';
import { useStage } from '../shell/Stage';
import { BoardCenter, BoardStatus, TurnPill } from '../game/BoardCenter';
import { Board3D } from '../game/Board3D';
import { getWebGL } from '../lib/gfx';
import type { Region } from '../three/boardScene';
import { PlayerRail } from '../game/PlayerRail';
import { ActionDock, DrawerButtons, MiniFeed, TurnHero, type DrawerTab } from '../game/ActionDock';
import { ResultsScreen } from '../game/ResultsScreen';
import { HeroAvatar } from '../ui/HeroAvatar';
import { GameButton } from '../ui/Game';
import type { Action } from '../../engine/types';

export function GamePage({ controller }: { controller: GameController }) {
  const prefs = usePrefs();
  const st = useStage();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Warna pemain mengikuti hero yang dipilih
  const c = useMemo<GameController>(
    () => ({
      ...controller,
      state: { ...controller.state, players: controller.state.players.map((p) => ({ ...p, color: heroOf(p.pawn).color })) },
      dispatch: async (actor: string, action: Action) => {
        const err = await controller.dispatch(actor, action);
        if (err) {
          sfx.wrong();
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
  const [drawer, setDrawer] = useState<DrawerTab | null>(null);
  const [viewPlayer, setViewPlayer] = useState<string | null>(null);
  const [square, setSquare] = useState<number | null>(null);
  const [tutorial, setTutorial] = useState(!prefs.tutorialDone);
  const [menu, setMenu] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const { elapsed, remaining } = useClock(s);
  const [board3dFailed, setBoard3dFailed] = useState(false);
  const use3d = getWebGL() !== false && prefs.graphics !== 'off' && prefs.board === '3d' && !board3dFailed;
  const centerRef = useRef<HTMLElement>(null);
  const [region, setRegion] = useState<Region | null>(null);
  useLayoutEffect(() => {
    const el = centerRef.current;
    if (!use3d || !el) return;
    const measure = () => setRegion({ x: el.offsetLeft - 8, y: el.offsetTop, w: el.offsetWidth + 16, h: el.offsetHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [use3d]);
  const meId = c.mode === 'online' ? c.me : (s.players[0]?.id ?? null);

  // Statistik profil: catat jawaban pemain di perangkat ini
  useEffect(() => {
    recordAnswers(s, meId);
  }, [s, meId]);

  const assetPlayer = viewPlayer ?? (c.mode === 'online' && c.me ? c.me : s.pending?.kind === 'debt' ? s.pending.debt.debtorId : s.players[s.current].id);

  // Kartu tindakan tertunda — dapat diperkecil, muncul lagi saat fase berubah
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

  const canPause = c.mode === 'local' || c.isHost;
  const actorAny = c.me ?? s.players.find((p) => !p.bankrupt)!.id;
  const exit = () => {
    if (c.mode === 'local' || s.stage === 'finished') c.exit();
    else setConfirmExit(true);
  };

  if (s.stage === 'finished' && !fx.busy) {
    return (
      <ResultsScreen
        state={s}
        meId={meId}
        mode={c.mode}
        onHome={c.exit}
        onRematch={c.mode === 'local' ? c.rematch : c.isHost ? c.rematch : undefined}
        rematchLabel={c.mode === 'local' ? 'MAIN LAGI' : 'MAIN LAGI (LOBBY)'}
      />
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

  // Ukuran papan: setinggi panggung, menyisakan kolom kiri & kanan minimal 200 unit
  const B = Math.floor(Math.min(st.h - 24, st.w - 2 * 205 - 40));
  const diceSize = Math.round(B * 0.085);
  const warn = remaining != null && remaining < 5 * 60_000;
  const muted = !prefs.sfx && !prefs.music;

  return (
    <motion.div className="absolute inset-0 overflow-hidden game-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
      {use3d ? (
        <Board3D
          state={s}
          fx={fx}
          region={region}
          quality={prefs.graphics === 'low' ? 'low' : 'high'}
          pixelScale={st.s}
          reducedMotion={prefs.reducedMotion}
          cinematic={prefs.cinematic}
          lowPower={!!drawer || showPending || square !== null || menu || tutorial || s.paused || confirmEnd || confirmExit}
          onTileClick={(i) => (sfx.select(), setSquare(i))}
          onFail={() => setBoard3dFailed(true)}
        />
      ) : (
        <div className="absolute inset-0 hex-bg opacity-40" />
      )}
      <div className="vignette pointer-events-none absolute inset-0" />

      <div className={`relative flex h-full items-stretch gap-[14px] p-3 ${use3d ? 'pointer-events-none' : ''}`}>
        {/* ============ KIRI: pemain ============ */}
        <motion.aside initial={{ x: -60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.15, type: 'spring', stiffness: 220, damping: 26 }} className={`pointer-events-auto flex flex-col gap-2 ${use3d ? 'w-[212px] shrink-0' : 'min-w-[205px] flex-1'}`}>
          <div className="flex items-center gap-2">
            <button onClick={() => (sfx.back(), exit())} className="press flex h-10 items-center gap-1.5 rounded-xl bg-navy-900/80 pl-1.5 pr-2.5 ring-1 ring-white/12 hover:bg-navy-800" aria-label="Keluar ke lobby" data-testid="game-exit">
              <LogoMark size={28} />
              <span className="font-game text-[14px] font-black italic tracking-tight">
                PATHO<span className="text-brand-300">POLY</span>
              </span>
            </button>
            <div className={`ml-auto flex h-10 items-center gap-1.5 rounded-xl px-2.5 font-game text-[15px] font-bold tabular-nums ring-1 ${warn ? 'animate-pulse bg-red-500/25 text-red-100 ring-red-400/50' : 'bg-navy-900/80 text-slate-100 ring-white/12'}`} title={remaining != null ? 'Sisa waktu (mode singkat)' : 'Durasi permainan'} data-tour="timer">
              <Timer size={15} className={warn ? '' : 'text-brand-300'} />
              {remaining != null ? mmss(remaining) : mmss(elapsed)}
            </div>
          </div>
          {c.room && (
            <button
              onClick={() => {
                navigator.clipboard?.writeText(c.room!.code).catch(() => {});
                sfx.select();
              }}
              className="flex items-center justify-center gap-2 rounded-lg bg-white/[0.05] py-1 font-mono text-[12px] tracking-[0.3em] text-brand-200 ring-1 ring-white/10"
              title="Salin kode room"
            >
              ROOM {c.room.code} <Copy size={11} />
            </button>
          )}
          <PlayerRail state={s} popups={fx.popups} room={c.room} me={c.me} selected={drawer === 'assets' ? assetPlayer : null} onSelect={(id) => (setViewPlayer(id), setDrawer('assets'), sfx.whoosh())} />
        </motion.aside>

        {/* ============ TENGAH: papan ============ */}
        {use3d ? (
          <section ref={centerRef} className="pointer-events-none relative min-w-0 flex-1" data-tour="board" data-testid="board-region">
            <div className="absolute left-1 top-0 flex w-[780px] flex-col items-start gap-2 [container-type:inline-size]">
              <TurnPill state={s} size={30} />
              <div className="flex max-w-full justify-start text-left [&_.justify-center]:justify-start [&_.items-center]:items-start">
                <BoardStatus state={s} fx={fx} />
              </div>
            </div>
            <div className="absolute left-1/2 top-1/2 h-[18%] w-[22%] -translate-x-1/2 -translate-y-1/2" data-tour="dice" />
          </section>
        ) : (
          <motion.section initial={{ scale: 0.9, opacity: 0, rotateX: 18 }} animate={{ scale: 1, opacity: 1, rotateX: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 18 }} className="grid shrink-0 place-items-center" style={{ width: B, perspective: 1400 }}>
            <div style={{ width: B * 0.965, height: B * 0.965 }} data-tour="board">
              <Board
                state={s}
                positions={fx.positions}
                activePlayerId={s.stage === 'initialRoll' ? null : s.players[s.current].id}
                highlight={fx.flashTile}
                landing={fx.landing}
                moving={fx.moving}
                onTileClick={(i) => (sfx.select(), setSquare(i))}
                center={<BoardCenter state={s} fx={fx} diceSize={diceSize} />}
              />
            </div>
          </motion.section>
        )}

        {/* ============ KANAN: kontrol & aksi ============ */}
        <motion.aside initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.15, type: 'spring', stiffness: 220, damping: 26 }} className={`pointer-events-auto flex flex-col gap-2 ${use3d ? 'w-[212px] shrink-0' : 'min-w-[205px] flex-1'}`}>
          <div className="flex justify-end gap-1.5" data-tour="topbar">
            {canPause && (
              <HudIcon label={s.paused ? 'Lanjutkan' : 'Jeda'} onClick={() => c.dispatch(actorAny, { type: s.paused ? 'RESUME' : 'PAUSE' })} testId="pause">
                {s.paused ? <Play size={18} /> : <Pause size={18} />}
              </HudIcon>
            )}
            <HudIcon
              label={muted ? 'Nyalakan suara' : 'Matikan suara'}
              onClick={() => {
                setPrefs(muted ? { sfx: true, music: true } : { sfx: false, music: false });
                syncMusic();
              }}
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </HudIcon>
            <HudIcon label="Tutorial" onClick={() => setTutorial(true)}>
              <GraduationCap size={18} />
            </HudIcon>
            <HudIcon label="Pengaturan" onClick={() => setMenu(true)} testId="game-menu">
              <Settings size={18} />
            </HudIcon>
          </div>
          <TurnHero state={s} />
          <MiniFeed state={s} onMore={() => (sfx.whoosh(), setDrawer('log'))} />
          <div data-tour="drawers">
            <DrawerButtons onOpen={setDrawer} />
          </div>
          <ActionDock c={c} fx={fx} pendingHidden={!!s.pending && dismissed === pendingKey} onOpenPending={() => setDismissed(null)} />
        </motion.aside>
      </div>

      {/* Banner status */}
      <div className="pointer-events-none absolute inset-x-0 top-2 z-30 flex flex-col items-center gap-1.5">
        {c.mode === 'online' && net.status !== 'online' && (
          <div className="flex items-center gap-2 rounded-full bg-red-500/90 px-4 py-1.5 text-[13px] font-bold text-white shadow-xl">
            <WifiOff size={15} /> Koneksi terputus — menyambung ulang…
          </div>
        )}
        {remaining === 0 && (
          <div className="flex items-center gap-2 rounded-full bg-amber-400 px-4 py-1.5 text-[13px] font-bold text-navy-950 shadow-xl">
            <Flag size={15} /> Waktu habis! Permainan berakhir setelah giliran ini.
          </div>
        )}
      </div>

      {/* ============ LACI: aset, riwayat, transaksi, statistik ============ */}
      <AnimatePresence>
        {drawer && (
          <>
            <motion.div className="absolute inset-0 z-40 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(null)} />
            <motion.div
              className="absolute inset-y-0 right-0 z-40 flex w-[min(460px,52%)] flex-col border-l border-brand-300/20 bg-[linear-gradient(180deg,#0b2236f5,#061527fa)] shadow-[-30px_0_60px_-20px_#000]"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 340, damping: 34 }}
              data-testid="drawer"
            >
              <div className="flex items-center gap-1 border-b border-white/10 p-2">
                {(
                  [
                    ['assets', 'Aset', <Briefcase size={15} key="a" />],
                    ['log', 'Riwayat', <History size={15} key="b" />],
                    ['tx', 'Transaksi', <Receipt size={15} key="c" />],
                    ['stats', 'Statistik', <BarChart3 size={15} key="d" />],
                  ] as const
                ).map(([k, label, icon]) => (
                  <button key={k} onClick={() => (sfx.click(), setDrawer(k))} className={`press flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-game text-[12.5px] font-bold ${drawer === k ? 'bg-brand-400 text-navy-950' : 'text-slate-300 hover:bg-white/8'}`}>
                    {icon}
                    {label}
                  </button>
                ))}
                <button onClick={() => (sfx.back(), setDrawer(null))} className="press ml-auto grid size-8 place-items-center rounded-lg bg-white/8 hover:bg-white/15" aria-label="Tutup laci" data-testid="drawer-close">
                  <X size={16} />
                </button>
              </div>
              {drawer === 'assets' && (
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar px-2 pt-2">
                  {s.players.map((p) => (
                    <button key={p.id} onClick={() => (sfx.select(), setViewPlayer(p.id))} className={`press flex shrink-0 items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-2.5 font-game text-[12px] font-bold ring-1 ${assetPlayer === p.id ? 'bg-white/15 ring-white/50' : 'bg-white/5 ring-white/10'}`}>
                      <HeroAvatar pawn={p.pawn} color={p.color} size={22} ring={false} />
                      {p.name}
                    </button>
                  ))}
                </div>
              )}
              <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin p-2.5">
                {drawer === 'assets' && <AssetsPanel c={c} playerId={assetPlayer} onOpenSquare={setSquare} />}
                {drawer === 'log' && <ActivityLog state={s} />}
                {drawer === 'tx' && <TransactionLog state={s} />}
                {drawer === 'stats' && <StatsTable state={s} />}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Tindakan tertunda (kartu kasus, tawaran beli, sewa, utang) */}
      <Modal open={showPending} onClose={() => setDismissed(pendingKey)} label="Tindakan permainan" size={s.pending?.kind === 'question' ? 'xl' : 'lg'}>
        <div className="rounded-3xl bg-[linear-gradient(180deg,#0d2639,#081a2b)] p-5 ring-1 ring-brand-300/20" data-testid="pending-panel">
          {pendingPanel}
        </div>
      </Modal>

      {/* Info petak */}
      <Modal open={square !== null && !showPending} onClose={() => setSquare(null)} label="Informasi petak" size={square !== null && s.properties[square]?.owner && canActAs(c, s.properties[square].owner) ? 'lg' : 'sm'}>
        {square !== null && (
          <div className="flex items-start gap-4 rounded-3xl bg-navy-900 p-3 ring-1 ring-white/10">
            <div className="w-[min(380px,100%)] shrink-0">
              <SquareInfoCard square={square} state={s} />
            </div>
            {s.properties[square]?.owner && canActAs(c, s.properties[square].owner) && (
              <div className="min-w-0 flex-1 space-y-2 pt-10">
                <div className="font-game text-[12px] font-bold uppercase tracking-[0.16em] text-brand-200/80">Kelola petak</div>
                <ActionButtons c={c} actor={s.properties[square].owner!} square={square} />
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Menu pengaturan */}
      <Modal open={menu} onClose={() => setMenu(false)} label="Pengaturan" size="sm">
        <div className="space-y-3 rounded-3xl bg-navy-900 p-5 ring-1 ring-white/10">
          <div className="font-game text-[18px] font-black uppercase italic">Pengaturan</div>
          <SoundSettings />
          <div className="border-t border-white/10 pt-3">
            <BoardSettings webgl={getWebGL() !== false} />
          </div>
          <div className="grid gap-2 pt-1">
            <GameButton tone="ghost" size="sm" onClick={() => (setMenu(false), setTutorial(true))} icon={<GraduationCap size={15} />}>
              Tutorial interaktif
            </GameButton>
            {canPause && (
              <GameButton tone="ghost" size="sm" onClick={() => (setMenu(false), setConfirmEnd(true))} icon={<Flag size={15} />} testId="end-game">
                Akhiri & hitung kekayaan
              </GameButton>
            )}
            <GameButton tone="danger" size="sm" onClick={() => (setMenu(false), exit())} icon={<LogOut size={15} />}>
              {c.mode === 'online' ? 'Keluar dari room' : 'Kembali ke lobby'}
            </GameButton>
          </div>
        </div>
      </Modal>

      <Modal open={confirmEnd} onClose={() => setConfirmEnd(false)} label="Akhiri permainan" size="sm">
        <div className="rounded-3xl bg-navy-900 p-6 ring-1 ring-white/10">
          <h3 className="font-game text-xl font-black">Akhiri permainan sekarang?</h3>
          <p className="mt-2 text-sm text-slate-300">Pemenang ditentukan dari total kekayaan (koin + harga petak + modul + sertifikat). Jika sama, jawaban benar terbanyak menang.</p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <GameButton tone="ghost" onClick={() => setConfirmEnd(false)}>
              Batal
            </GameButton>
            <GameButton
              tone="danger"
              icon={<Flag size={17} />}
              testId="confirm-end"
              onClick={() => {
                setConfirmEnd(false);
                c.dispatch(actorAny, { type: 'END_GAME' });
              }}
            >
              Akhiri
            </GameButton>
          </div>
        </div>
      </Modal>

      <Modal open={confirmExit} onClose={() => setConfirmExit(false)} label="Keluar" size="sm">
        <div className="rounded-3xl bg-navy-900 p-6 ring-1 ring-white/10">
          <h3 className="font-game text-xl font-black">Keluar dari room?</h3>
          <p className="mt-2 text-sm text-slate-300">Keluar saat permainan berlangsung berarti menyerah: seluruh asetmu kembali ke bank. Menutup tab saja tidak membuatmu keluar — buka situs ini lagi untuk kembali.</p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <GameButton tone="ghost" onClick={() => setConfirmExit(false)}>
              Tetap main
            </GameButton>
            <GameButton tone="danger" onClick={() => (setConfirmExit(false), c.exit())}>
              Keluar
            </GameButton>
          </div>
        </div>
      </Modal>

      {/* Jeda */}
      <AnimatePresence>
        {s.paused && (
          <motion.div className="absolute inset-0 z-[55] grid place-items-center bg-[#020a14]/90" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} data-testid="paused">
            <div className="text-center">
              <motion.div animate={{ scale: [1, 1.06, 1] }} transition={{ repeat: Infinity, duration: 2 }} className="mx-auto grid size-24 place-items-center rounded-full bg-white/10 ring-2 ring-brand-300/50">
                <Pause size={42} />
              </motion.div>
              <h2 className="mt-4 font-game text-4xl font-black uppercase italic">Dijeda</h2>
              <p className="mt-1 text-slate-400">Timer berhenti selama jeda.</p>
              {canPause ? (
                <GameButton tone="teal" size="lg" className="mt-6" onClick={() => c.dispatch(actorAny, { type: 'RESUME' })} icon={<Play size={18} fill="currentColor" />} testId="resume-game">
                  LANJUTKAN
                </GameButton>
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
          <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} className="absolute inset-x-0 bottom-4 z-[95] mx-auto w-fit max-w-[70%] rounded-2xl bg-red-500 px-4 py-2.5 text-sm font-semibold text-white shadow-2xl">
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
    </motion.div>
  );
}

function HudIcon({ children, onClick, label, testId }: { children: React.ReactNode; onClick: () => void; label: string; testId?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      data-testid={testId}
      onClick={() => {
        sfx.click();
        onClick();
      }}
      className="press grid size-10 place-items-center rounded-xl bg-navy-900/80 text-slate-200 ring-1 ring-inset ring-white/12 hover:bg-navy-800 hover:text-white"
    >
      {children}
    </button>
  );
}
