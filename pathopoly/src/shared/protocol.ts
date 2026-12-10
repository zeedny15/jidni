import type { Action, GameState, Settings } from '../engine/types';

export interface MemberView {
  id: string;
  name: string;
  avatar: string;
  pawn: string;
  connected: boolean;
  isHost: boolean;
}

export type RoomStatus = 'lobby' | 'playing' | 'finished';

export interface RoomView {
  code: string;
  hostId: string;
  status: RoomStatus;
  maxPlayers: number;
  settings: Settings;
  members: MemberView[];
  game: GameState | null;
  you: string;
}

export interface ProfileInput {
  name: string;
  avatar: string;
  pawn: string;
}

export type Ack<T = {}> = (res: ({ ok: true } & T) | { ok: false; error: string }) => void;

export interface ClientToServer {
  'room:create': (p: ProfileInput & { maxPlayers: number; settings: Partial<Settings> }, ack: Ack<{ code: string; playerId: string; token: string }>) => void;
  'room:join': (p: ProfileInput & { code: string }, ack: Ack<{ code: string; playerId: string; token: string }>) => void;
  'room:resume': (p: { code: string; token: string }, ack: Ack<{ code: string; playerId: string }>) => void;
  'room:update': (p: { maxPlayers?: number; settings?: Partial<Settings> }, ack: Ack) => void;
  'room:profile': (p: Partial<ProfileInput>, ack: Ack) => void;
  'room:start': (p: {}, ack: Ack) => void;
  'room:leave': (p: {}, ack: Ack) => void;
  'room:kick': (p: { playerId: string }, ack: Ack) => void;
  'room:rematch': (p: {}, ack: Ack) => void;
  'game:action': (p: { action: Action }, ack: Ack) => void;
}

export interface ServerToClient {
  'room:state': (room: RoomView) => void;
  'room:closed': (p: { reason: string }) => void;
}

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 5;
