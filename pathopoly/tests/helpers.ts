import { applyAction, createGame, expectedActor, liquidationValue, currentPlayer } from '../src/engine/engine';
import type { Action, Ctx, GameState, Settings } from '../src/engine/types';
import { BOARD } from '../src/engine/board';

/** PRNG deterministik (mulberry32) */
export function seeded(seed = 42) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** RNG yang dapat dipaksa: masukkan nilai dadu yang diinginkan */
export class TestRng {
  private queue: number[] = [];
  private base = seeded(7);
  dice(...values: number[]) {
    for (const v of values) this.queue.push((v - 1) / 6 + 0.001);
    return this;
  }
  fn = () => (this.queue.length ? this.queue.shift()! : this.base());
}

export function setup(n = 2, settings: Partial<Settings> = {}) {
  const rng = new TestRng();
  let now = 1_000_000;
  const ctx = (): Ctx => ({ now, rng: rng.fn });
  const players = Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `Pemain ${i + 1}`, avatar: '🧑‍⚕️', pawn: 'stetoskop' }));
  let state = createGame('test', players, settings, ctx());
  // Lewati lempar urutan: pemain 1 memulai
  state.stage = 'preRoll';
  state.current = 0;
  state.turnNumber = 1;
  state.orderRolls = {};

  const api = {
    rng,
    get state() {
      return state;
    },
    set state(s: GameState) {
      state = s;
    },
    tick(ms: number) {
      now += ms;
    },
    ctx,
    act(actor: string, action: Action, ...dice: number[]) {
      if (dice.length) rng.dice(...dice);
      const r = applyAction(state, actor, action, ctx());
      if (!r.ok) throw new Error(r.error);
      state = r.state;
      return state;
    },
    tryAct(actor: string, action: Action) {
      return applyAction(state, actor, action, ctx());
    },
    p(id: string) {
      return state.players.find((x) => x.id === id)!;
    },
    /** Tempatkan pemain di posisi tertentu */
    place(id: string, pos: number) {
      state.players.find((x) => x.id === id)!.position = pos;
    },
    own(id: string, ...squares: number[]) {
      for (const s of squares) state.properties[s].owner = id;
    },
    /** Jawab pertanyaan aktif (mode penguji) dengan hasil tertentu */
    answer(correct: boolean) {
      const q = (state.pending as any).q;
      api.act(q.answererId, { type: 'SUBMIT_ANSWER', text: 'jawaban' });
      api.act(q.examinerId, { type: 'JUDGE', correct });
      api.act(q.answererId, { type: 'CONTINUE' });
    },
    current: () => currentPlayer(state),
    liq: (id: string) => liquidationValue(state, id),
    expected: () => expectedActor(state),
  };
  return api;
}

export const idx = (name: string) => {
  const s = BOARD.find((b) => b.name === name || b.short === name || b.diseaseId === name);
  if (!s) throw new Error('No square ' + name);
  return s.index;
};
