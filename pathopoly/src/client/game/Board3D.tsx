import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import type { GameState } from '../../engine/types';
import { BOARD_SIZE, groupSquares } from '../../engine/board';
import type { GroupId } from '../../engine/data';
import type { FxState } from '../lib/useEventPlayer';
import type { BoardSnapshot, BoardView, Region } from '../three/boardScene';
import { sfx } from '../lib/sound';

interface Props {
  state: GameState;
  fx: FxState;
  region: Region | null;
  quality: 'high' | 'low';
  pixelScale: number;
  reducedMotion: boolean;
  cinematic: boolean;
  /** Kurangi laju gambar saat panel/laci terbuka agar animasi antarmuka tetap mulus */
  lowPower: boolean;
  onTileClick: (i: number) => void;
  onFail: () => void;
}

/**
 * Papan 3D isometrik. Adegan three.js dimuat terpisah (lazy) lalu diberi potret keadaan
 * permainan setiap kali state/efek berubah. Bila gagal dimuat, onFail() membuat GamePage
 * kembali ke papan 2D.
 */
export function Board3D({ state: s, fx, region, quality, pixelScale, reducedMotion, cinematic, lowPower, onTileClick, onFail }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<BoardView | null>(null);
  const [ready, setReady] = useState(false);
  const [zoom, setZoom] = useState(1);
  const clickRef = useRef(onTileClick);
  clickRef.current = onTileClick;
  const failRef = useRef(onFail);
  failRef.current = onFail;

  // Buat adegan sekali; dibuat ulang hanya jika kualitas grafis berubah
  useEffect(() => {
    let alive = true;
    let v: BoardView | null = null;
    setReady(false);
    // Kanvas baru untuk setiap adegan: konteks WebGL lama yang sudah dilepas tidak dipakai ulang
    const cv = document.createElement('canvas');
    cv.className = 'absolute inset-0 block h-full w-full';
    cv.dataset.testid = 'board-3d';
    cv.setAttribute('aria-label', 'Papan permainan 3D');
    host.current!.appendChild(cv);
    import('../three/boardScene')
      .then(({ createBoardScene }) => {
        if (!alive) return null;
        return createBoardScene(cv, {
          quality,
          pixelScale,
          reducedMotion,
          cinematic,
          onTileClick: (i) => clickRef.current(i),
          onZoom: (z) => setZoom(z),
        });
      })
      .then((created) => {
        if (!created) return;
        if (!alive) {
          created.dispose();
          return;
        }
        v = created;
        view.current = created;
        setReady(true);
      })
      .catch((err) => {
        console.error('Papan 3D gagal dimuat', err);
        if (alive) failRef.current();
      });
    return () => {
      alive = false;
      v?.dispose();
      view.current = null;
      cv.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quality]);

  useEffect(() => view.current?.setPixelScale(pixelScale), [pixelScale, ready]);
  useEffect(() => view.current?.setCinematic(cinematic && !reducedMotion), [cinematic, reducedMotion, ready]);
  useEffect(() => view.current?.setLowPower(lowPower), [lowPower, ready]);
  useEffect(() => {
    if (region) view.current?.setRegion(region);
  }, [region?.x, region?.y, region?.w, region?.h, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // Potret keadaan untuk adegan
  const snapshot = useMemo<BoardSnapshot>(
    () => ({
      players: s.players.map((p) => ({
        id: p.id,
        pawn: p.pawn,
        color: p.color,
        pos: fx.positions[p.id] ?? p.position,
        bankrupt: p.bankrupt,
        inIsolation: p.inIsolation && (fx.positions[p.id] ?? p.position) === 10,
      })),
      active: s.stage === 'initialRoll' || s.stage === 'finished' ? null : s.players[s.current].id,
      props: Array.from({ length: BOARD_SIZE }, (_, i) => {
        const pr = s.properties[i];
        if (!pr) return null;
        const owner = pr.owner ? s.players.find((p) => p.id === pr.owner) : null;
        return { ownerColor: owner ? owner.color : null, modules: pr.modules, certificate: pr.certificate, mortgaged: pr.mortgaged };
      }),
      highlight: fx.flashTile,
    }),
    [s.players, s.properties, s.stage, s.current, fx.positions, fx.flashTile],
  );
  useEffect(() => {
    view.current?.sync(snapshot);
  }, [snapshot, ready]);

  const colorOf = (id: string) => s.players.find((p) => p.id === id)?.color ?? '#2dd4bf';

  // Dadu
  const lastRoll = useRef(fx.rollId);
  useEffect(() => {
    if (!ready) return;
    if (fx.rollId !== lastRoll.current && fx.dice) {
      lastRoll.current = fx.rollId;
      view.current?.roll(fx.dice, reducedMotion);
    } else if (!fx.rolling) view.current?.showDice(fx.dice);
  }, [fx.rollId, fx.dice, fx.rolling, ready, reducedMotion]);

  // Efek mendarat, membeli, jawaban benar, perayaan
  useEffect(() => {
    if (fx.landing) view.current?.land(fx.landing.square, colorOf(fx.landing.playerId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fx.landing?.key]);
  useEffect(() => {
    if (fx.stamp) view.current?.stamp(fx.stamp.square, colorOf(fx.stamp.playerId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fx.stamp?.key]);
  useEffect(() => {
    if (fx.answer?.correct) view.current?.cheer(fx.answer.playerId);
  }, [fx.answer?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const c = fx.celebration;
    if (!c) return;
    if (c.kind === 'group') view.current?.celebrate(groupSquares(c.group as GroupId), colorOf(c.playerId));
    else view.current?.celebrate([c.square], '#fbbf24');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fx.celebration?.id]);

  return (
    <>
      <div ref={host} className="absolute inset-0" />
      <AnimatePresence>
        {!ready && region && (
          <motion.div
            className="pointer-events-none absolute grid place-items-center"
            style={{ left: region.x, top: region.y, width: region.w, height: region.h }}
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.4 } }}
          >
            <div className="flex flex-col items-center gap-3">
              <div className="size-12 animate-spin rounded-full border-4 border-brand-300/25 border-t-brand-300" />
              <div className="font-game text-[13px] font-bold uppercase tracking-[0.2em] text-brand-100/80">Menyiapkan papan 3D…</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {ready && region && (
        <button
          type="button"
          onClick={() => {
            sfx.click();
            view.current?.setZoom(zoom > 1.05 ? 1 : 1.9);
          }}
          className="press absolute z-10 grid size-11 place-items-center rounded-2xl bg-navy-900/85 text-brand-100 shadow-lg ring-1 ring-inset ring-white/15 hover:text-white"
          style={{ left: region.x + 6, top: region.y + region.h - 52 }}
          aria-label={zoom > 1.05 ? 'Lihat seluruh papan' : 'Perbesar papan'}
          title={zoom > 1.05 ? 'Lihat seluruh papan' : 'Perbesar (cubit / scroll juga bisa)'}
          data-testid="board-zoom"
        >
          {zoom > 1.05 ? <ZoomOut size={20} /> : <ZoomIn size={20} />}
        </button>
      )}
    </>
  );
}
