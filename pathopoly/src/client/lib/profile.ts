import { useSyncExternalStore } from 'react';
import { CLINICAL_CASES, DISEASES } from '../../engine/data';
import type { GameState } from '../../engine/types';
import { HEROES } from './heroes';

/**
 * Profil pemain di perangkat ini (disimpan di localStorage): nama, hero, level/XP,
 * dompet MedCoin hadiah pertandingan, statistik, koleksi kartu yang dikuasai, lencana,
 * dan papan peringkat perangkat. Tidak memengaruhi aturan permainan.
 */
export interface MatchRecord {
  at: number;
  gameId: string;
  rank: number;
  players: number;
  wealth: number;
  win: boolean;
  correct: number;
  wrong: number;
  mode: 'local' | 'online';
  xp: number;
  medcoin: number;
}

export interface Profile {
  name: string;
  hero: string;
  xp: number;
  medcoin: number;
  games: number;
  wins: number;
  correct: number;
  wrong: number;
  bestWealth: number;
  /** id penyakit → jumlah jawaban benar */
  mastered: Record<string, number>;
  groupStats: Record<number, { c: number; w: number }>;
  badges: string[];
  auras: string[];
  aura: string;
  history: MatchRecord[];
  /** gameId → seq event jawaban terakhir yang sudah dihitung */
  seen: Record<string, number>;
  recorded: string[];
}

export interface BoardEntry {
  name: string;
  hero: string;
  games: number;
  wins: number;
  bestWealth: number;
  correct: number;
  last: number;
}

const KEY = 'pathopoly:profile';
const LB_KEY = 'pathopoly:leaderboard';

const fresh = (): Profile => ({
  name: '',
  hero: HEROES[0].id,
  xp: 0,
  medcoin: 0,
  games: 0,
  wins: 0,
  correct: 0,
  wrong: 0,
  bestWealth: 0,
  mastered: {},
  groupStats: {},
  badges: [],
  auras: ['default'],
  aura: 'default',
  history: [],
  seen: {},
  recorded: [],
});

function read<T>(key: string, fb: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fb, ...JSON.parse(raw) } : fb;
  } catch {
    return fb;
  }
}
function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* penyimpanan tidak tersedia */
  }
}

let profile: Profile = read(KEY, fresh());
let board: { entries: BoardEntry[] } = read(LB_KEY, { entries: [] as BoardEntry[] });
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export const getProfile = () => profile;
export function updateProfile(p: Partial<Profile> | ((p: Profile) => Partial<Profile>)) {
  profile = { ...profile, ...(typeof p === 'function' ? p(profile) : p) };
  write(KEY, profile);
  emit();
}
export function useProfile() {
  return useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => profile,
  );
}
export function useLeaderboard() {
  return useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => board,
  );
}
export function resetProfile() {
  profile = { ...fresh(), name: profile.name, hero: profile.hero };
  board = { entries: [] };
  write(KEY, profile);
  write(LB_KEY, board);
  emit();
}

/* ---------------- Level ---------------- */
/** XP kumulatif minimum untuk mencapai level n (n ≥ 1) */
export const xpForLevel = (n: number) => 50 * (n - 1) * n;
export function levelOf(xp: number) {
  let n = 1;
  while (xp >= xpForLevel(n + 1)) n++;
  const cur = xpForLevel(n);
  const next = xpForLevel(n + 1);
  return { level: n, into: xp - cur, need: next - cur, pct: (xp - cur) / (next - cur) };
}
export function titleOf(level: number) {
  if (level >= 15) return 'Konsulen';
  if (level >= 11) return 'Spesialis';
  if (level >= 8) return 'Residen';
  if (level >= 5) return 'Dokter Muda';
  if (level >= 3) return 'Koas';
  return 'Mahasiswa Preklinik';
}

/* ---------------- Aura panggung (kosmetik, dibeli dengan MedCoin) ---------------- */
export const AURAS = [
  { id: 'default', name: 'Warna Hero', color: '', price: 0 },
  { id: 'aqua', name: 'Aqua Steril', color: '#22d3ee', price: 150 },
  { id: 'emerald', name: 'Zamrud Medis', color: '#34d399', price: 300 },
  { id: 'royal', name: 'Ungu Neuron', color: '#a78bfa', price: 500 },
  { id: 'crimson', name: 'Merah Hemoglobin', color: '#fb7185', price: 700 },
  { id: 'gold', name: 'Emas Konsulen', color: '#fbbf24', price: 1000 },
] as const;

export function buyAura(id: string) {
  const a = AURAS.find((x) => x.id === id);
  if (!a || profile.auras.includes(id) || profile.medcoin < a.price) return false;
  updateProfile((p) => ({ medcoin: p.medcoin - a.price, auras: [...p.auras, id], aura: id }));
  return true;
}

/* ---------------- Lencana ---------------- */
export const BADGES = [
  { id: 'first-game', name: 'Jaga Pertama', desc: 'Selesaikan satu pertandingan', icon: 'Stethoscope' },
  { id: 'first-win', name: 'Juara Bangsal', desc: 'Menangkan satu pertandingan', icon: 'Trophy' },
  { id: 'correct-10', name: 'Diagnosis Tajam', desc: 'Jawab benar 10 kasus klinis', icon: 'Brain' },
  { id: 'correct-50', name: 'Patofisiolog', desc: 'Jawab benar 50 kasus klinis', icon: 'GraduationCap' },
  { id: 'master-11', name: 'Separuh Kurikulum', desc: 'Kuasai 11 dari 22 kartu penyakit', icon: 'BookOpen' },
  { id: 'master-22', name: 'Ensiklopedia Hidup', desc: 'Kuasai seluruh 22 kartu penyakit', icon: 'Library' },
  { id: 'rich', name: 'Direktur RS', desc: 'Akhiri pertandingan dengan kekayaan ≥ 3.000', icon: 'Landmark' },
  { id: 'veteran', name: 'Veteran Jaga', desc: 'Mainkan 10 pertandingan', icon: 'Medal' },
] as const;

function checkBadges(p: Profile) {
  const got = new Set(p.badges);
  const m = Object.values(p.mastered).filter((x) => x > 0).length;
  if (p.games >= 1) got.add('first-game');
  if (p.wins >= 1) got.add('first-win');
  if (p.correct >= 10) got.add('correct-10');
  if (p.correct >= 50) got.add('correct-50');
  if (m >= 11) got.add('master-11');
  if (m >= 22) got.add('master-22');
  if (p.bestWealth >= 3000) got.add('rich');
  if (p.games >= 10) got.add('veteran');
  return [...got];
}

/* ---------------- Pencatatan dari permainan ---------------- */
const diseaseOfCard = (cardNo: number) => {
  const id = CLINICAL_CASES.find((c) => c.no === cardNo)?.diseaseId;
  return DISEASES.find((d) => d.id === id);
};

/**
 * Catat event jawaban baru milik pemain profil (dipanggil setiap state berubah).
 * Menggunakan seq event agar tidak terhitung dua kali.
 */
export function recordAnswers(state: GameState, meId: string | null) {
  if (!meId) return;
  const last = profile.seen[state.id] ?? 0;
  const fresh = state.events.filter((e) => e.seq > last && e.type === 'answer' && e.playerId === meId);
  const maxSeq = state.events.length ? state.events[state.events.length - 1].seq : last;
  if (!fresh.length) return;
  updateProfile((p) => {
    const mastered = { ...p.mastered };
    const groupStats = { ...p.groupStats };
    let c = 0;
    let w = 0;
    for (const e of fresh) {
      if (e.type !== 'answer') continue;
      const d = diseaseOfCard(e.cardNo);
      if (!d) continue;
      const gs = { ...(groupStats[d.group] ?? { c: 0, w: 0 }) };
      if (e.correct) {
        c++;
        gs.c++;
        mastered[d.id] = (mastered[d.id] ?? 0) + 1;
      } else {
        w++;
        gs.w++;
      }
      groupStats[d.group] = gs;
    }
    const next = { ...p, mastered, groupStats, correct: p.correct + c, wrong: p.wrong + w, xp: p.xp + c * 15 + w * 3, seen: trimSeen({ ...p.seen, [state.id]: maxSeq }) };
    return { ...next, badges: checkBadges(next) };
  });
}

function trimSeen(seen: Record<string, number>) {
  const keys = Object.keys(seen);
  if (keys.length <= 20) return seen;
  return Object.fromEntries(keys.slice(-20).map((k) => [k, seen[k]]));
}

export interface MatchReward {
  xp: number;
  medcoin: number;
  levelBefore: number;
  levelAfter: number;
  rank: number;
  win: boolean;
}

/** Catat hasil akhir satu pertandingan (sekali per gameId). Mengembalikan hadiah untuk pemain profil. */
export function recordMatch(state: GameState, meId: string | null, mode: 'local' | 'online'): MatchReward | null {
  if (!state.rankings) return null;
  // Papan peringkat perangkat: semua pemain pertandingan ini
  if (!profile.recorded.includes(state.id)) {
    const entries = [...board.entries];
    for (const r of state.rankings) {
      const pl = state.players.find((x) => x.id === r.playerId)!;
      const name = pl.name.trim();
      const i = entries.findIndex((e) => e.name.toLowerCase() === name.toLowerCase());
      const e: BoardEntry = i >= 0 ? { ...entries[i] } : { name, hero: pl.pawn, games: 0, wins: 0, bestWealth: 0, correct: 0, last: 0 };
      e.games++;
      if (r.rank === 1 && !r.bankrupt) e.wins++;
      e.bestWealth = Math.max(e.bestWealth, r.wealth);
      e.correct += r.correct;
      e.hero = pl.pawn;
      e.last = Date.now();
      if (i >= 0) entries[i] = e;
      else entries.push(e);
    }
    board = { entries: entries.sort((a, b) => b.last - a.last).slice(0, 60) };
    write(LB_KEY, board);
  }
  const mine = meId ? state.rankings.find((r) => r.playerId === meId) : null;
  const already = profile.history.find((h) => h.gameId === state.id);
  if (already) return { xp: already.xp, medcoin: already.medcoin, levelBefore: levelOf(profile.xp - already.xp).level, levelAfter: levelOf(profile.xp).level, rank: already.rank, win: already.win };
  if (profile.recorded.includes(state.id) || !mine) {
    if (!profile.recorded.includes(state.id)) updateProfile((p) => ({ recorded: [...p.recorded, state.id].slice(-40) }));
    else emit();
    return null;
  }
  const win = mine.rank === 1 && !mine.bankrupt;
  const n = state.players.length;
  const xp = 60 + (win ? 100 : 0) + Math.max(0, n - mine.rank) * 15;
  const medcoin = 20 + mine.correct * 5 + (win ? 60 : 0) + Math.floor(mine.wealth / 100);
  const before = levelOf(profile.xp).level;
  updateProfile((p) => {
    const next: Profile = {
      ...p,
      xp: p.xp + xp,
      medcoin: p.medcoin + medcoin,
      games: p.games + 1,
      wins: p.wins + (win ? 1 : 0),
      bestWealth: Math.max(p.bestWealth, mine.wealth),
      recorded: [...p.recorded, state.id].slice(-40),
      history: [{ at: Date.now(), gameId: state.id, rank: mine.rank, players: n, wealth: mine.wealth, win, correct: mine.correct, wrong: mine.wrong, mode, xp, medcoin }, ...p.history].slice(0, 30),
    };
    return { ...next, badges: checkBadges(next) };
  });
  return { xp, medcoin, levelBefore: before, levelAfter: levelOf(profile.xp).level, rank: mine.rank, win };
}
