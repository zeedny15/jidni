import crypto from 'node:crypto';
import { applyAction, createGame, isTimeUp, viewFor } from '../src/engine/engine';
import { RULES } from '../src/engine/data';
import { AVATARS, PAWNS, isPawn } from '../src/engine/pieces';
import type { Action, GameState, Settings } from '../src/engine/types';
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, type ProfileInput, type RoomStatus, type RoomView } from '../src/shared/protocol';

export interface StoredMember {
  id: string;
  token: string;
  name: string;
  avatar: string;
  pawn: string;
  joinedAt: number;
}

export interface StoredRoom {
  code: string;
  hostId: string;
  status: RoomStatus;
  maxPlayers: number;
  settings: Settings;
  members: StoredMember[];
  game: GameState | null;
  createdAt: number;
  updatedAt: number;
}

export class RoomError extends Error {}
const fail = (m: string): never => {
  throw new RoomError(m);
};

const ACTION_TYPES = new Set<Action['type']>([
  'ROLL_ORDER', 'ROLL', 'BUY', 'DECLINE_BUY', 'RENT_ANSWER', 'RENT_PAY_FULL', 'SUBMIT_ANSWER', 'JUDGE', 'CONTINUE',
  'ISO_PAY', 'ISO_USE_CARD', 'ISO_ANSWER', 'BUILD', 'CERTIFY', 'SELL_BUILDING', 'MORTGAGE', 'UNMORTGAGE', 'PAY_DEBT',
  'DECLARE_BANKRUPTCY', 'END_TURN', 'PAUSE', 'RESUME', 'END_GAME', 'RESIGN',
]);

/** Validasi bentuk tindakan dari klien — klien tidak dipercaya */
export function sanitizeAction(a: unknown): Action {
  if (!a || typeof a !== 'object') return fail('Tindakan tidak sah.');
  const x = a as Record<string, unknown>;
  if (typeof x.type !== 'string' || !ACTION_TYPES.has(x.type as Action['type'])) return fail('Jenis tindakan tidak dikenal.');
  const t = x.type as Action['type'];
  switch (t) {
    case 'BUILD':
    case 'CERTIFY':
    case 'SELL_BUILDING':
    case 'MORTGAGE':
    case 'UNMORTGAGE': {
      const sq = x.square;
      if (typeof sq !== 'number' || !Number.isInteger(sq) || sq < 0 || sq > 39) return fail('Petak tidak sah.');
      return { type: t, square: sq };
    }
    case 'SUBMIT_ANSWER': {
      const out: Action = { type: 'SUBMIT_ANSWER' };
      if (typeof x.text === 'string') out.text = x.text.slice(0, 500);
      if (typeof x.choice === 'number' && Number.isInteger(x.choice)) out.choice = x.choice;
      return out;
    }
    case 'JUDGE':
      if (typeof x.correct !== 'boolean') return fail('Penilaian tidak sah.');
      return { type: 'JUDGE', correct: x.correct };
    default:
      return { type: t } as Action;
  }
}

export function cleanProfile(p: Partial<ProfileInput>): Partial<ProfileInput> {
  const out: Partial<ProfileInput> = {};
  if (p.name !== undefined) {
    if (typeof p.name !== 'string') fail('Nama tidak sah.');
    const n = p.name.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 18);
    if (!n) fail('Nama tidak boleh kosong.');
    out.name = n;
  }
  if (p.avatar !== undefined) {
    if (typeof p.avatar !== 'string' || !(AVATARS as readonly string[]).includes(p.avatar)) fail('Avatar tidak sah.');
    out.avatar = p.avatar;
  }
  if (p.pawn !== undefined) {
    if (typeof p.pawn !== 'string' || !isPawn(p.pawn)) fail('Pion tidak sah.');
    out.pawn = p.pawn;
  }
  return out;
}

export function cleanSettings(s: Partial<Settings> | undefined, base: Settings): Settings {
  const out = { ...base };
  if (!s || typeof s !== 'object') return out;
  if (s.mode === 'standard' || s.mode === 'short') out.mode = s.mode;
  if (s.answerMode === 'examiner' || s.answerMode === 'choice') out.answerMode = s.answerMode;
  if (typeof s.shortMinutes === 'number' && Number.isInteger(s.shortMinutes) && s.shortMinutes >= 10 && s.shortMinutes <= 120) out.shortMinutes = s.shortMinutes;
  return out;
}

const DEFAULTS: Settings = { mode: 'standard', shortMinutes: RULES.shortGameMinutes, answerMode: 'examiner' };

export class RoomManager {
  rooms = new Map<string, StoredRoom>();
  /** playerId → jumlah koneksi aktif */
  online = new Map<string, number>();

  constructor(private now: () => number = Date.now, private rng: () => number = cryptoRandom) {}

  private newCode() {
    for (let tries = 0; tries < 1000; tries++) {
      let c = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) c += ROOM_CODE_ALPHABET[crypto.randomInt(ROOM_CODE_ALPHABET.length)];
      if (!this.rooms.has(c)) return c;
    }
    return fail('Gagal membuat kode room.');
  }

  get(code: string) {
    const r = this.rooms.get(String(code || '').toUpperCase().trim());
    if (!r) return fail('Room tidak ditemukan. Periksa kembali kodenya.');
    return r;
  }

  private member(room: StoredRoom, id: string) {
    const m = room.members.find((x) => x.id === id);
    if (!m) return fail('Kamu bukan anggota room ini.');
    return m;
  }

  private freePawn(room: StoredRoom, preferred?: string) {
    const used = new Set(room.members.map((m) => m.pawn));
    if (preferred && !used.has(preferred)) return preferred;
    return PAWNS.find((p) => !used.has(p.id))!.id;
  }

  create(input: ProfileInput & { maxPlayers: number; settings: Partial<Settings> }) {
    const prof = cleanProfile(input) as ProfileInput;
    if (!prof.name || !prof.avatar || !prof.pawn) fail('Lengkapi nama, avatar, dan pion.');
    const max = Number(input.maxPlayers);
    if (!Number.isInteger(max) || max < RULES.minPlayers || max > RULES.maxPlayers) fail('Jumlah pemain harus 2–6.');
    const code = this.newCode();
    const host: StoredMember = { id: crypto.randomUUID(), token: crypto.randomBytes(24).toString('hex'), ...prof, joinedAt: this.now() };
    const room: StoredRoom = {
      code,
      hostId: host.id,
      status: 'lobby',
      maxPlayers: max,
      settings: cleanSettings(input.settings, DEFAULTS),
      members: [host],
      game: null,
      createdAt: this.now(),
      updatedAt: this.now(),
    };
    this.rooms.set(code, room);
    return { room, member: host };
  }

  join(codeRaw: string, input: ProfileInput) {
    const room = this.get(codeRaw);
    if (room.status !== 'lobby') fail('Permainan di room ini sudah dimulai.');
    if (room.members.length >= room.maxPlayers) fail('Room sudah penuh.');
    const prof = cleanProfile(input) as ProfileInput;
    if (!prof.name || !prof.avatar || !prof.pawn) fail('Lengkapi nama, avatar, dan pion.');
    let nm = prof.name;
    let k = 2;
    while (room.members.some((m) => m.name.toLowerCase() === nm.toLowerCase())) nm = `${prof.name} ${k++}`;
    const m: StoredMember = { id: crypto.randomUUID(), token: crypto.randomBytes(24).toString('hex'), ...prof, name: nm, pawn: this.freePawn(room, prof.pawn), joinedAt: this.now() };
    room.members.push(m);
    room.updatedAt = this.now();
    return { room, member: m };
  }

  resume(codeRaw: string, token: string) {
    const room = this.get(codeRaw);
    const m = room.members.find((x) => typeof token === 'string' && x.token.length === token.length && crypto.timingSafeEqual(Buffer.from(x.token), Buffer.from(token)));
    if (!m) fail('Sesi tidak valid untuk room ini.');
    return { room, member: m! };
  }

  updateRoom(room: StoredRoom, actor: string, p: { maxPlayers?: number; settings?: Partial<Settings> }) {
    if (room.hostId !== actor) fail('Hanya host yang dapat mengubah pengaturan.');
    if (room.status !== 'lobby') fail('Pengaturan hanya dapat diubah di lobby.');
    if (p.maxPlayers !== undefined) {
      const max = Number(p.maxPlayers);
      if (!Number.isInteger(max) || max < RULES.minPlayers || max > RULES.maxPlayers) fail('Jumlah pemain harus 2–6.');
      if (max < room.members.length) fail('Jumlah maksimal tidak boleh kurang dari pemain yang sudah bergabung.');
      room.maxPlayers = max;
    }
    if (p.settings) room.settings = cleanSettings(p.settings, room.settings);
    room.updatedAt = this.now();
  }

  updateProfile(room: StoredRoom, actor: string, p: Partial<ProfileInput>) {
    if (room.status !== 'lobby') fail('Profil hanya dapat diubah di lobby.');
    const m = this.member(room, actor);
    const prof = cleanProfile(p);
    if (prof.pawn && room.members.some((x) => x.id !== actor && x.pawn === prof.pawn)) fail('Pion sudah dipilih pemain lain.');
    Object.assign(m, prof);
    room.updatedAt = this.now();
  }

  start(room: StoredRoom, actor: string) {
    if (room.hostId !== actor) fail('Hanya host yang dapat memulai permainan.');
    if (room.status !== 'lobby') fail('Permainan sudah dimulai.');
    if (room.members.length < RULES.minPlayers) fail('Butuh minimal 2 pemain.');
    room.game = createGame(
      room.code + '-' + this.now(),
      room.members.map((m) => ({ id: m.id, name: m.name, avatar: m.avatar, pawn: m.pawn })),
      room.settings,
      { now: this.now(), rng: this.rng },
    );
    room.status = 'playing';
    room.updatedAt = this.now();
  }

  act(room: StoredRoom, actor: string, raw: unknown) {
    if (room.status !== 'playing' || !room.game) fail('Permainan belum berjalan.');
    this.member(room, actor);
    const action = sanitizeAction(raw);
    const g = room.game!;
    // Tindakan yang memengaruhi seluruh meja dibatasi untuk host
    if ((action.type === 'PAUSE' || action.type === 'RESUME') && room.hostId !== actor) fail('Hanya host yang dapat menjeda/melanjutkan.');
    if (action.type === 'END_GAME' && room.hostId !== actor && !isTimeUp(g, this.now())) fail('Hanya host yang dapat mengakhiri permainan.');
    const res = applyAction(g, actor, action, { now: this.now(), rng: this.rng });
    if (!res.ok) fail(res.error);
    room.game = (res as { ok: true; state: GameState }).state;
    if (room.game.stage === 'finished') room.status = 'finished';
    room.updatedAt = this.now();
  }

  /** Host mengeluarkan pemain (mis. pemain terputus) — saat bermain, asetnya kembali ke bank */
  kick(room: StoredRoom, actor: string, target: string) {
    if (room.hostId !== actor) fail('Hanya host yang dapat mengeluarkan pemain.');
    if (target === actor) fail('Host tidak dapat mengeluarkan dirinya sendiri.');
    this.member(room, target);
    if (room.status === 'lobby') {
      room.members = room.members.filter((m) => m.id !== target);
    } else if (room.status === 'playing' && room.game) {
      const p = room.game.players.find((x) => x.id === target);
      if (p && !p.bankrupt) {
        const res = applyAction(room.game, target, { type: 'RESIGN' }, { now: this.now(), rng: this.rng });
        if (!res.ok) fail(res.error);
        room.game = (res as { ok: true; state: GameState }).state;
        if (room.game.stage === 'finished') room.status = 'finished';
      }
    }
    room.updatedAt = this.now();
  }

  leave(room: StoredRoom, actor: string) {
    if (room.status === 'lobby') {
      room.members = room.members.filter((m) => m.id !== actor);
      if (room.members.length === 0) {
        this.rooms.delete(room.code);
        return 'deleted' as const;
      }
      if (room.hostId === actor) room.hostId = room.members[0].id;
    } else if (room.status === 'playing' && room.game) {
      const p = room.game.players.find((x) => x.id === actor);
      if (p && !p.bankrupt) {
        const res = applyAction(room.game, actor, { type: 'RESIGN' }, { now: this.now(), rng: this.rng });
        if (res.ok) room.game = res.state;
        if (room.game.stage === 'finished') room.status = 'finished';
      }
      if (room.hostId === actor) {
        const next = room.members.find((m) => m.id !== actor && (this.online.get(m.id) ?? 0) > 0) ?? room.members.find((m) => m.id !== actor);
        if (next) room.hostId = next.id;
      }
    }
    room.updatedAt = this.now();
    return 'left' as const;
  }

  rematch(room: StoredRoom, actor: string) {
    if (room.hostId !== actor) fail('Hanya host yang dapat memulai ulang.');
    if (room.status !== 'finished') fail('Permainan belum selesai.');
    room.status = 'lobby';
    room.game = null;
    room.updatedAt = this.now();
  }

  view(room: StoredRoom, viewer: string): RoomView {
    return {
      code: room.code,
      hostId: room.hostId,
      status: room.status,
      maxPlayers: room.maxPlayers,
      settings: room.settings,
      members: room.members.map((m) => ({
        id: m.id,
        name: m.name,
        avatar: m.avatar,
        pawn: m.pawn,
        connected: (this.online.get(m.id) ?? 0) > 0,
        isHost: m.id === room.hostId,
      })),
      game: room.game ? viewFor(room.game, viewer) : null,
      you: viewer,
    };
  }

  /** Bersihkan room yang tidak aktif */
  sweep(maxIdleMs: number) {
    const removed: string[] = [];
    for (const [code, r] of this.rooms) {
      const anyoneOnline = r.members.some((m) => (this.online.get(m.id) ?? 0) > 0);
      if (!anyoneOnline && this.now() - r.updatedAt > maxIdleMs) {
        this.rooms.delete(code);
        removed.push(code);
      }
    }
    return removed;
  }
}

export function cryptoRandom() {
  return crypto.randomInt(0, 2 ** 47) / 2 ** 47;
}
