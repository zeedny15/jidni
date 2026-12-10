import { applyAction, createGame } from '../../engine/engine';
import type { Action, GameState, PlayerSetup, Settings } from '../../engine/types';

const KEY = 'pathopoly:local-game';

export function rng() {
  const a = new Uint32Array(2);
  crypto.getRandomValues(a);
  return (a[0] * 2 ** 21 + (a[1] >>> 11)) / 2 ** 53;
}

export function newLocalGame(players: PlayerSetup[], settings: Partial<Settings>) {
  const g = createGame('local-' + Date.now(), players, settings, { now: Date.now(), rng });
  saveLocal(g);
  return g;
}

export function loadLocal(): GameState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const g = JSON.parse(raw) as GameState;
    if (g.version !== 1) return null;
    return g;
  } catch {
    return null;
  }
}

export function saveLocal(g: GameState | null) {
  try {
    if (g) localStorage.setItem(KEY, JSON.stringify(g));
    else localStorage.removeItem(KEY);
  } catch {
    /* penyimpanan penuh / mode privat */
  }
}

export function localAct(g: GameState, actor: string, action: Action) {
  return applyAction(g, actor, action, { now: Date.now(), rng });
}
