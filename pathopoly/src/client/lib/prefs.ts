import { useSyncExternalStore } from 'react';

export interface Prefs {
  sfx: boolean;
  music: boolean;
  sfxVolume: number;
  musicVolume: number;
  tutorialDone: boolean;
  reducedMotion: boolean;
  lastName: string;
  lastAvatar: string;
  lastPawn: string;
  /** Kualitas grafis 3D (lobby & papan) */
  graphics: 'high' | 'low' | 'off';
  /** Tampilan papan permainan */
  board: '3d' | '2d';
  /** Kamera papan 3D mendekat mengikuti pion yang berjalan */
  cinematic: boolean;
  /** Musik latar: aransemen piano Mars Bela Negara atau musik orisinal PATHOPOLY */
  musicTrack: MusicTrack;
}

export type MusicTrack = 'mars' | 'orisinal';

const KEY = 'pathopoly:prefs';
const DEFAULTS: Prefs = {
  sfx: true,
  music: true,
  sfxVolume: 0.7,
  musicVolume: 0.35,
  tutorialDone: false,
  reducedMotion: false,
  lastName: '',
  lastAvatar: '🧑‍⚕️',
  lastPawn: 'stetoskop',
  graphics: 'high',
  board: '3d',
  cinematic: true,
  musicTrack: 'mars',
};

let current: Prefs = (() => {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return DEFAULTS;
  }
})();
const subs = new Set<() => void>();

export function getPrefs() {
  return current;
}
export function setPrefs(p: Partial<Prefs>) {
  current = { ...current, ...p };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* mode privat */
  }
  subs.forEach((f) => f());
}
export function usePrefs() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => current,
  );
}
