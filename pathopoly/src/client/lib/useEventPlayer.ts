import { useEffect, useRef, useState } from 'react';
import type { GameEvent, GameState } from '../../engine/types';
import { BOARD, BOARD_SIZE } from '../../engine/board';
import { sfx } from './sound';
import { getPrefs } from './prefs';

export interface MoneyPopup {
  id: number;
  playerId: string;
  delta: number;
}
export interface Toast {
  id: number;
  text: string;
  tone: 'good' | 'bad' | 'info' | 'money';
}
export type Celebration = { id: number; kind: 'group'; playerId: string; group: number } | { id: number; kind: 'certificate'; playerId: string; square: number };

export interface FxState {
  positions: Record<string, number>;
  dice: [number, number] | null;
  rolling: boolean;
  busy: boolean;
  popups: MoneyPopup[];
  toasts: Toast[];
  celebration: Celebration | null;
  chance: { cardNo: number; playerId: string } | null;
  answer: { correct: boolean; playerId: string; key: number } | null;
  flashTile: number | null;
  stamp: { square: number; playerId: string; key: number } | null;
  /** Bertambah setiap kali dadu dilempar (memicu animasi dadu 3D) */
  rollId: number;
  /** Efek mendarat di petak */
  landing: { square: number; playerId: string; key: number } | null;
  /** Pemain yang pionnya sedang bergerak */
  moving: string | null;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let uid = 1;

export function useEventPlayer(state: GameState) {
  const lastSeq = useRef<number>(state.events.length ? state.events[state.events.length - 1].seq : 0);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const pendingCount = useRef(0);
  const stateRef = useRef(state);
  stateRef.current = state;
  const skipRef = useRef<(() => void) | null>(null);

  const [fx, setFx] = useState<FxState>(() => ({
    positions: Object.fromEntries(state.players.map((p) => [p.id, p.position])),
    dice: state.dice,
    rolling: false,
    busy: false,
    popups: [],
    toasts: [],
    celebration: null,
    chance: null,
    answer: null,
    flashTile: null,
    stamp: null,
    rollId: 0,
    landing: null,
    moving: null,
  }));
  const set = (patch: Partial<FxState> | ((f: FxState) => Partial<FxState>)) => setFx((f) => ({ ...f, ...(typeof patch === 'function' ? patch(f) : patch) }));

  const toast = (text: string, tone: Toast['tone'] = 'info') => {
    const id = uid++;
    set((f) => ({ toasts: [...f.toasts.slice(-3), { id, text, tone }] }));
    setTimeout(() => set((f) => ({ toasts: f.toasts.filter((t) => t.id !== id) })), 3200);
  };

  /** Tunggu durasi tertentu, tetapi dapat dipercepat (klik "lewati") */
  const hold = (ms: number) =>
    new Promise<void>((resolve) => {
      const t = setTimeout(done, ms);
      function done() {
        clearTimeout(t);
        skipRef.current = null;
        resolve();
      }
      skipRef.current = done;
    });

  /** Animasi & bunyi sesuai jenis petak tempat pion berhenti */
  async function land(square: number, playerId: string, fast: boolean) {
    const key = uid++;
    set({ flashTile: square, landing: { square, playerId, key } });
    sfx.land(BOARD[square].type);
    setTimeout(() => set((f) => ({ ...(f.flashTile === square ? { flashTile: null } : {}), ...(f.landing?.key === key ? { landing: null } : {}) })), 1500);
    await wait(fast ? 80 : 650);
  }

  const name = (id: string) => stateRef.current.players.find((p) => p.id === id)?.name ?? '';

  async function play(e: GameEvent) {
    const fast = getPrefs().reducedMotion;
    switch (e.type) {
      case 'dice': {
        // Dadu 3D langsung diarahkan ke hasil; animasi lemparan ±1 detik
        set((f) => ({ rolling: true, dice: e.dice, rollId: f.rollId + 1 }));
        sfx.dice();
        await wait(fast ? 200 : 1050);
        set({ rolling: false });
        await wait(fast ? 50 : 200);
        return;
      }
      case 'move': {
        set({ moving: e.playerId });
        if (fast || e.steps > 20) {
          set((f) => ({ positions: { ...f.positions, [e.playerId]: e.to } }));
          sfx.step();
          await wait(200);
        } else {
          // Pion melompat satu petak demi satu petak sampai jumlah mata dadu.
          // Jeda langkah sedikit lebih panjang dari lompatan papan 3D (0,24 dtk)
          // supaya tiap pendaratan di petak terlihat jelas.
          const stepMs = e.steps > 10 ? 250 : 290;
          for (let k = 1; k <= e.steps; k++) {
            const p = (((e.from + e.dir * k) % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
            set((f) => ({ positions: { ...f.positions, [e.playerId]: p } }));
            sfx.step();
            await wait(stepMs);
          }
        }
        set({ moving: null });
        await land(e.to, e.playerId, fast);
        return;
      }
      case 'teleport': {
        await wait(fast ? 50 : 250);
        set((f) => ({ positions: { ...f.positions, [e.playerId]: e.to } }));
        await wait(fast ? 50 : 350);
        set({ flashTile: e.to });
        setTimeout(() => set((f) => (f.flashTile === e.to ? { flashTile: null } : {})), 1400);
        return;
      }
      case 'money': {
        const id = uid++;
        set((f) => ({ popups: [...f.popups, { id, playerId: e.playerId, delta: e.delta }] }));
        setTimeout(() => set((f) => ({ popups: f.popups.filter((p) => p.id !== id) })), 1800);
        if (e.delta > 0) sfx.coin();
        else sfx.pay();
        await wait(fast ? 30 : 120);
        return;
      }
      case 'buy': {
        sfx.buy();
        set({ stamp: { square: e.square, playerId: e.playerId, key: uid++ } });
        await wait(fast ? 200 : 1100);
        set({ stamp: null });
        return;
      }
      case 'rent': {
        toast(`${name(e.from)} membayar sewa ${e.amount} koin kepada ${name(e.to)}${e.discounted ? ' (diskon 50%)' : ''}`, 'money');
        return;
      }
      case 'answer': {
        if (e.correct) sfx.correct();
        else sfx.wrong();
        set({ answer: { correct: e.correct, playerId: e.playerId, key: uid++ } });
        await wait(fast ? 300 : 1100);
        set({ answer: null });
        return;
      }
      case 'chance': {
        sfx.card();
        set({ chance: { cardNo: e.cardNo, playerId: e.playerId } });
        await hold(fast ? 1500 : 3600);
        set({ chance: null });
        await wait(150);
        return;
      }
      case 'groupComplete': {
        sfx.fanfare();
        set({ celebration: { id: uid++, kind: 'group', playerId: e.playerId, group: e.group } });
        await hold(3200);
        set({ celebration: null });
        return;
      }
      case 'certificate': {
        sfx.fanfare();
        set({ celebration: { id: uid++, kind: 'certificate', playerId: e.playerId, square: e.square } });
        await hold(3000);
        set({ celebration: null });
        return;
      }
      case 'build':
        sfx.buy();
        return;
      case 'isolation':
        if (e.entering) {
          sfx.alarm();
          toast(`${name(e.playerId)} masuk Ruang Isolasi`, 'bad');
        } else toast(`${name(e.playerId)} keluar dari Ruang Isolasi`, 'good');
        return;
      case 'bankrupt':
        sfx.wrong();
        toast(`${name(e.playerId)} bangkrut!`, 'bad');
        await wait(600);
        return;
      case 'gameOver':
        sfx.fanfare();
        return;
    }
  }

  useEffect(() => {
    const fresh = state.events.filter((e) => e.seq > lastSeq.current);
    if (fresh.length) lastSeq.current = fresh[fresh.length - 1].seq;
    pendingCount.current++;
    set({ busy: true });
    chain.current = chain.current.then(async () => {
      for (const e of fresh) {
        try {
          await play(e);
        } catch {
          /* abaikan */
        }
      }
      pendingCount.current--;
      if (pendingCount.current === 0) {
        const s = stateRef.current;
        set({ busy: false, positions: Object.fromEntries(s.players.map((p) => [p.id, p.position])), ...(s.dice ? { dice: s.dice } : {}) });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // Bunyi giliran baru
  const prevTurn = useRef(state.turnNumber);
  useEffect(() => {
    if (state.turnNumber !== prevTurn.current) {
      prevTurn.current = state.turnNumber;
      sfx.turn();
    }
  }, [state.turnNumber]);

  return { fx, skip: () => skipRef.current?.(), toast };
}
