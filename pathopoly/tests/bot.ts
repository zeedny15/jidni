import { BOARD, OWNABLE_INDICES, groupSquares } from '../src/engine/board';
import { buildLevel, currentPlayer, expectedActor, ownsWholeGroup, redeemCost, moduleCostOf } from '../src/engine/engine';
import type { Action, GameState } from '../src/engine/types';

/** Kebijakan bot acak namun sah — dipakai untuk uji simulasi */
export function botMove(s: GameState, rnd: () => number): { actor: string; action: Action } | null {
  const actor = expectedActor(s);
  if (!actor) return null;
  const me = s.players.find((p) => p.id === actor)!;
  if (s.stage === 'initialRoll') return { actor, action: { type: 'ROLL_ORDER' } };
  const pend = s.pending;
  if (pend?.kind === 'debt') {
    if (me.coins >= pend.debt.amount) return { actor, action: { type: 'PAY_DEBT' } };
    const mine = OWNABLE_INDICES.filter((i) => s.properties[i].owner === actor);
    const built = mine.filter((i) => buildLevel(s, i) > 0);
    if (built.length) {
      const top = built.sort((a, b) => buildLevel(s, b) - buildLevel(s, a))[0];
      return { actor, action: { type: 'SELL_BUILDING', square: top } };
    }
    const m = mine.find((i) => !s.properties[i].mortgaged);
    if (m != null) return { actor, action: { type: 'MORTGAGE', square: m } };
    return { actor, action: { type: 'DECLARE_BANKRUPTCY' } };
  }
  if (pend?.kind === 'question') {
    const q = pend.q;
    if (!q.submitted) {
      return q.mode === 'choice'
        ? { actor, action: { type: 'SUBMIT_ANSWER', choice: Math.floor(rnd() * 4) } }
        : { actor, action: { type: 'SUBMIT_ANSWER', text: 'jawaban bot' } };
    }
    if (q.result === null) return { actor, action: { type: 'JUDGE', correct: rnd() < 0.6 } };
    return { actor, action: { type: 'CONTINUE' } };
  }
  if (pend?.kind === 'buyOffer') {
    const price = BOARD[pend.square].price!;
    return { actor, action: { type: me.coins >= price && rnd() < 0.85 ? 'BUY' : 'DECLINE_BUY' } };
  }
  if (pend?.kind === 'rentOffer') return { actor, action: { type: rnd() < 0.7 ? 'RENT_ANSWER' : 'RENT_PAY_FULL' } };

  const cur = currentPlayer(s);
  // Manajemen aset acak
  if (rnd() < 0.3) {
    const mine = OWNABLE_INDICES.filter((i) => s.properties[i].owner === cur.id);
    const mortgaged = mine.filter((i) => s.properties[i].mortgaged && cur.coins > redeemCost(i) + 300);
    if (mortgaged.length) return { actor: cur.id, action: { type: 'UNMORTGAGE', square: mortgaged[0] } };
    for (const i of mine) {
      const g = BOARD[i].group;
      if (!g || !ownsWholeGroup(s, cur.id, g)) continue;
      if (s.properties[i].modules === 4 && rnd() < 0.5) return { actor: cur.id, action: { type: 'CERTIFY', square: i } };
      const min = Math.min(...groupSquares(g).map((x) => buildLevel(s, x)));
      if (buildLevel(s, i) === min && min < 4 && cur.coins > moduleCostOf(i) + 200) return { actor: cur.id, action: { type: 'BUILD', square: i } };
    }
  }
  if (s.stage === 'preRoll') {
    if (cur.inIsolation && !s.isolationAttempted) {
      const r = rnd();
      if (cur.hasFreeIsolationCard && r < 0.3) return { actor: cur.id, action: { type: 'ISO_USE_CARD' } };
      if (cur.coins >= 50 && r < 0.5) return { actor: cur.id, action: { type: 'ISO_PAY' } };
      if (r < 0.75) return { actor: cur.id, action: { type: 'ISO_ANSWER' } };
    }
    return { actor: cur.id, action: { type: 'ROLL' } };
  }
  if (s.stage === 'postRoll') return { actor: cur.id, action: { type: s.canRollAgain ? 'ROLL' : 'END_TURN' } };
  return null;
}
