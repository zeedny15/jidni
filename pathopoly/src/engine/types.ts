import type { GroupId } from './data';

export type GameMode = 'standard' | 'short';
/**
 * examiner : sesuai proposal — pemain di sebelah kiri (pemain berikutnya) menjadi penguji,
 *            melihat kunci jawaban, lalu menilai benar/salah.
 * choice   : pilihan ganda otomatis — pilihan pengecoh diambil dari kunci jawaban kartu lain.
 */
export type AnswerMode = 'examiner' | 'choice';

export interface Settings {
  mode: GameMode;
  /** Batas waktu mode singkat (menit). Proposal: sekitar 45 menit. */
  shortMinutes: number;
  answerMode: AnswerMode;
}

export interface PlayerSetup {
  id: string;
  name: string;
  avatar: string;
  pawn: string;
}

export interface PlayerStats {
  correct: number;
  wrong: number;
  rentPaid: number;
  rentReceived: number;
  propertiesBought: number;
  modulesBuilt: number;
  certificates: number;
}

export interface PlayerState extends PlayerSetup {
  color: string;
  coins: number;
  position: number;
  inIsolation: boolean;
  /** Jumlah giliran gagal keluar dari isolasi (maksimal 3 giliran) */
  isolationTurns: number;
  hasFreeIsolationCard: boolean;
  skipTurns: number;
  bankrupt: boolean;
  /** Urutan tersingkir (1 = pertama bangkrut) */
  eliminatedOrder: number | null;
  stats: PlayerStats;
}

export interface PropertyState {
  owner: string | null;
  modules: number;
  certificate: boolean;
  mortgaged: boolean;
}

export type QuestionPurpose = 'buy' | 'rent' | 'clinical' | 'isolation';

export interface Question {
  id: number;
  cardNo: number;
  /** Variasi soal 0–4 (0 = Tabel 2.2 proposal). Tidak ada pada simpanan lama → 0 */
  variant?: number;
  purpose: QuestionPurpose;
  answererId: string;
  /** Penguji yang ditunjuk: pemain aktif berikutnya (sebelah kiri) */
  examinerId: string;
  mode: 'examiner' | 'choice';
  square: number | null;
  rent: { ownerId: string; fullRent: number } | null;
  /** Pilihan jawaban (mode pilihan ganda) */
  options: string[] | null;
  /** Indeks jawaban benar — disembunyikan dari klien penjawab pada mode online */
  correctOption: number | null;
  typedAnswer: string | null;
  choice: number | null;
  submitted: boolean;
  result: boolean | null;
}

export type Continuation =
  | { type: 'finish' }
  | { type: 'isolationMove'; dice: [number, number] }
  | { type: 'rollAgainFromIsolation' };

export interface Debt {
  debtorId: string;
  creditorId: string | null; // null = bank
  amount: number;
  reason: string;
}

export type Pending =
  | { kind: 'question'; q: Question }
  | { kind: 'buyOffer'; square: number; playerId: string }
  | { kind: 'rentOffer'; square: number; playerId: string; ownerId: string; fullRent: number }
  | { kind: 'debt'; debt: Debt };

export type Stage = 'initialRoll' | 'preRoll' | 'postRoll' | 'finished';

export type GameEvent =
  | { seq: number; type: 'dice'; playerId: string; dice: [number, number]; purpose: 'move' | 'order' | 'isolation' }
  | { seq: number; type: 'move'; playerId: string; from: number; to: number; steps: number; dir: 1 | -1; passedStart: boolean }
  | { seq: number; type: 'teleport'; playerId: string; from: number; to: number }
  | { seq: number; type: 'money'; playerId: string; delta: number; reason: string }
  | { seq: number; type: 'buy'; playerId: string; square: number }
  | { seq: number; type: 'rent'; from: string; to: string; amount: number; square: number; discounted: boolean }
  | { seq: number; type: 'answer'; playerId: string; correct: boolean; cardNo: number }
  | { seq: number; type: 'chance'; playerId: string; cardNo: number }
  | { seq: number; type: 'groupComplete'; playerId: string; group: GroupId }
  | { seq: number; type: 'build'; playerId: string; square: number; modules: number }
  | { seq: number; type: 'certificate'; playerId: string; square: number }
  | { seq: number; type: 'isolation'; playerId: string; entering: boolean }
  | { seq: number; type: 'bankrupt'; playerId: string; creditorId: string | null }
  | { seq: number; type: 'gameOver'; winnerId: string | null };

export type DistributiveOmit<T, K extends keyof any> = T extends unknown ? Omit<T, K> : never;
export type NewEvent = DistributiveOmit<GameEvent, 'seq'>;

export interface LogEntry {
  seq: number;
  at: number;
  text: string;
  kind: 'info' | 'money' | 'good' | 'bad' | 'turn' | 'learn';
  playerId?: string;
}

export interface Transaction {
  seq: number;
  at: number;
  from: string | null; // null = bank
  to: string | null;
  amount: number;
  reason: string;
}

export interface Ranking {
  playerId: string;
  rank: number;
  wealth: number;
  coins: number;
  propertyValue: number;
  moduleValue: number;
  certificateValue: number;
  correct: number;
  wrong: number;
  bankrupt: boolean;
}

export interface GameState {
  version: 1;
  id: string;
  settings: Settings;
  players: PlayerState[];
  /** Kunci = indeks petak (hanya petak yang dapat dimiliki) */
  properties: Record<number, PropertyState>;
  bank: { modules: number; certificates: number };
  chanceDeck: number[];
  clinicalDeck: number[];
  /**
   * Sisa variasi soal per kartu kasus klinis pada putaran saat ini (kunci = nomor kartu).
   * Variasi diambil acak tanpa pengulangan sampai kelimanya keluar, lalu diacak ulang.
   * Opsional agar permainan yang tersimpan sebelum fitur ini tetap bisa dilanjutkan.
   */
  caseBags?: Record<number, number[]>;
  /** Variasi terakhir yang keluar per kartu (agar putaran baru tidak dibuka dengan soal yang sama) */
  caseLast?: Record<number, number>;
  stage: Stage;
  current: number; // indeks pemain
  turnNumber: number;
  orderRolls: Record<string, number | null>;
  dice: [number, number] | null;
  doublesCount: number;
  canRollAgain: boolean;
  /** Sudah mencoba keluar isolasi pada giliran ini */
  isolationAttempted: boolean;
  pending: Pending | null;
  debtQueue: Debt[];
  afterDebts: Continuation | null;
  paused: boolean;
  clock: { startedAt: number; elapsedMs: number; runningSince: number | null };
  seq: number;
  questionSeq: number;
  events: GameEvent[];
  log: LogEntry[];
  transactions: Transaction[];
  eliminatedCount: number;
  winnerId: string | null;
  rankings: Ranking[] | null;
  endReason: 'lastStanding' | 'timeUp' | 'manual' | null;
}

export type Action =
  | { type: 'ROLL_ORDER' }
  | { type: 'ROLL' }
  | { type: 'BUY' }
  | { type: 'DECLINE_BUY' }
  | { type: 'RENT_ANSWER' }
  | { type: 'RENT_PAY_FULL' }
  | { type: 'SUBMIT_ANSWER'; text?: string; choice?: number }
  | { type: 'JUDGE'; correct: boolean }
  | { type: 'CONTINUE' }
  | { type: 'ISO_PAY' }
  | { type: 'ISO_USE_CARD' }
  | { type: 'ISO_ANSWER' }
  | { type: 'BUILD'; square: number }
  | { type: 'CERTIFY'; square: number }
  | { type: 'SELL_BUILDING'; square: number }
  | { type: 'MORTGAGE'; square: number }
  | { type: 'UNMORTGAGE'; square: number }
  | { type: 'PAY_DEBT' }
  | { type: 'DECLARE_BANKRUPTCY' }
  | { type: 'END_TURN' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'END_GAME' }
  | { type: 'RESIGN' };

export interface Ctx {
  now: number;
  rng: () => number;
}

export type ActionResult = { ok: true; state: GameState } | { ok: false; error: string };
