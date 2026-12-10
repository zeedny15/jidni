import type { Action, GameState } from '../../engine/types';
import type { RoomView } from '../../shared/protocol';

export interface GameController {
  mode: 'local' | 'online';
  state: GameState;
  /** Online: id pemain di perangkat ini. Lokal: null (perangkat bertindak untuk semua pemain). */
  me: string | null;
  isHost: boolean;
  room?: RoomView;
  dispatch: (actor: string, action: Action) => Promise<string | null>;
  exit: () => void;
  rematch?: () => void;
  kick?: (playerId: string) => void;
}

export const canActAs = (c: GameController, id: string | null | undefined) => !!id && (c.mode === 'local' || c.me === id);
