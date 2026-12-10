import { io, type Socket } from 'socket.io-client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ClientToServer, RoomView, ServerToClient } from '../../shared/protocol';

/**
 * URL server multiplayer. Default: origin yang sama (server Node menyajikan frontend).
 * Bila frontend di-hosting terpisah (Vercel/GitHub Pages), set VITE_SERVER_URL saat build.
 */
export const SERVER_URL: string = (import.meta.env.VITE_SERVER_URL as string | undefined)?.replace(/\/$/, '') || window.location.origin;

type S = Socket<ServerToClient, ClientToServer>;
let socket: S | null = null;

export type ConnStatus = 'idle' | 'connecting' | 'online' | 'offline';
let status: ConnStatus = 'idle';
let room: RoomView | null = null;
let closedReason: string | null = null;
const subs = new Set<() => void>();
const notify = () => subs.forEach((f) => f());

export interface Session {
  code: string;
  token: string;
  playerId: string;
}
const SKEY = 'pathopoly:session';
export const getSession = (): Session | null => {
  try {
    return JSON.parse(localStorage.getItem(SKEY) || 'null');
  } catch {
    return null;
  }
};
export const setSession = (s: Session | null) => {
  try {
    if (s) localStorage.setItem(SKEY, JSON.stringify(s));
    else localStorage.removeItem(SKEY);
  } catch {
    /* penyimpanan diblokir (mode privat / sandbox) */
  }
};

export function getSocket(): S {
  if (socket) return socket;
  status = 'connecting';
  socket = io(SERVER_URL, { transports: ['websocket', 'polling'], reconnection: true, reconnectionDelay: 800, timeout: 10000 });
  socket.on('connect', () => {
    status = 'online';
    notify();
    // Sambung ulang otomatis ke room terakhir (mis. setelah halaman dimuat ulang / sinyal putus)
    const s = getSession();
    if (s) socket!.emit('room:resume', { code: s.code, token: s.token }, (r) => {
      if (!r.ok) {
        setSession(null);
        room = null;
        closedReason = r.error;
        notify();
      }
    });
  });
  socket.on('disconnect', () => {
    status = 'offline';
    notify();
  });
  socket.on('connect_error', () => {
    status = 'offline';
    notify();
  });
  socket.on('room:state', (r) => {
    room = r;
    closedReason = null;
    notify();
  });
  socket.on('room:closed', ({ reason }) => {
    setSession(null);
    room = null;
    closedReason = reason;
    notify();
  });
  notify();
  return socket;
}

export function call<E extends keyof ClientToServer>(ev: E, payload: Parameters<ClientToServer[E]>[0]): Promise<any> {
  const s = getSocket();
  return new Promise((resolve) => {
    let done = false;
    const t = setTimeout(() => {
      if (!done) resolve({ ok: false, error: 'Server tidak merespons. Periksa koneksi internet.' });
    }, 10000);
    (s.emit as any)(ev, payload, (res: any) => {
      done = true;
      clearTimeout(t);
      resolve(res);
    });
  });
}

export function useNet() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => snapshot(),
  );
}

let snap: { status: ConnStatus; room: RoomView | null; closedReason: string | null } = { status, room, closedReason };
function snapshot() {
  if (snap.status !== status || snap.room !== room || snap.closedReason !== closedReason) snap = { status, room, closedReason };
  return snap;
}

export function leaveRoom() {
  if (socket?.connected) socket.emit('room:leave', {}, () => {});
  setSession(null);
  room = null;
  notify();
}

/** Cek apakah server multiplayer dapat dihubungi */
/** Build pratinjau statis (tanpa server multiplayer), mis. untuk dicoba sebelum deploy */
export const IS_PREVIEW = import.meta.env.MODE === 'preview' || import.meta.env.VITE_PREVIEW === '1';

export function useServerHealth() {
  const [ok, setOk] = useState<boolean | null>(IS_PREVIEW ? false : null);
  useEffect(() => {
    if (IS_PREVIEW) return;
    let alive = true;
    const ctl = new AbortController();
    fetch(`${SERVER_URL}/healthz`, { signal: ctl.signal })
      .then((r) => r.json())
      .then((j) => alive && setOk(!!j.ok))
      .catch(() => alive && setOk(false));
    const t = setTimeout(() => ctl.abort(), 8000);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, []);
  return ok;
}
