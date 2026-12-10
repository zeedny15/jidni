/**
 * Server PATHOPOLY — sinkronisasi real-time & validasi aturan otoritatif.
 * - Socket.IO untuk komunikasi real-time
 * - Setiap tindakan pemain divalidasi oleh game engine yang sama dengan klien
 * - State room disimpan ke file JSON atau Redis (REDIS_URL) agar tidak hilang
 * - Menyajikan build frontend (dist/client) sehingga cukup satu layanan untuk deploy
 */
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Server, type Socket } from 'socket.io';
import { RoomError, RoomManager, type StoredRoom } from './rooms';
import { FileStore, MemoryStore, RedisStore, type RoomStore } from './store';
import type { ClientToServer, ServerToClient } from '../src/shared/protocol';

interface SocketData {
  code?: string;
  playerId?: string;
}

export interface ServerOptions {
  port?: number;
  store?: RoomStore;
  staticDir?: string | null;
  corsOrigin?: string | string[];
  log?: boolean;
}

export async function startServer(opts: ServerOptions = {}) {
  const port = opts.port ?? Number(process.env.PORT ?? 3001);
  const log = opts.log ?? true;
  const store: RoomStore =
    opts.store ??
    (process.env.REDIS_URL
      ? new RedisStore(process.env.REDIS_URL)
      : process.env.DATA_DIR === 'memory'
        ? new MemoryStore()
        : new FileStore(process.env.DATA_DIR ?? path.resolve(process.cwd(), 'data/rooms')));

  const manager = new RoomManager();
  try {
    for (const r of await store.loadAll()) manager.rooms.set(r.code, r);
    if (log) console.log(`[pathopoly] ${manager.rooms.size} room dimuat dari penyimpanan.`);
  } catch (e) {
    console.error('[pathopoly] gagal memuat room:', e);
  }

  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  // Origin frontend yang diizinkan (frontend di domain lain, mis. GitHub Pages / Vercel)
  const corsEnv = process.env.CORS_ORIGIN?.split(',').map((s) => s.trim()).filter(Boolean);
  const corsOrigin: string | string[] = opts.corsOrigin ?? (corsEnv && corsEnv.length ? corsEnv : '*');
  const allowOrigin = (origin: string | undefined) =>
    corsOrigin === '*' ? '*' : origin && (Array.isArray(corsOrigin) ? corsOrigin : [corsOrigin]).includes(origin) ? origin : null;

  app.get('/healthz', (req, res) => {
    const allowed = allowOrigin(req.headers.origin);
    if (allowed) {
      res.setHeader('Access-Control-Allow-Origin', allowed);
      if (allowed !== '*') res.setHeader('Vary', 'Origin');
    }
    res.json({ ok: true, rooms: manager.rooms.size, time: new Date().toISOString() });
  });

  const here = path.dirname(fileURLToPath(import.meta.url));
  const staticDir = opts.staticDir === undefined ? path.resolve(here, '../client') : opts.staticDir;
  if (staticDir && fs.existsSync(path.join(staticDir, 'index.html'))) {
    app.use(express.static(staticDir, { maxAge: '1h', index: false }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/socket.io')) return next();
      res.sendFile(path.join(staticDir, 'index.html'));
    });
    if (log) console.log(`[pathopoly] menyajikan frontend dari ${staticDir}`);
  }

  const server = http.createServer(app);
  const io = new Server<ClientToServer, ServerToClient, {}, SocketData>(server, {
    cors: { origin: corsOrigin },
    maxHttpBufferSize: 64 * 1024,
    pingInterval: 20_000,
    pingTimeout: 25_000,
  });

  /* ---------- Persistensi (debounce per room) ---------- */
  const saveTimers = new Map<string, NodeJS.Timeout>();
  const persist = (room: StoredRoom) => {
    clearTimeout(saveTimers.get(room.code));
    saveTimers.set(
      room.code,
      setTimeout(() => {
        saveTimers.delete(room.code);
        if (!manager.rooms.has(room.code)) return;
        store.save(room).catch((e) => console.error('[pathopoly] gagal menyimpan room', room.code, e));
      }, 300),
    );
  };

  const broadcast = (room: StoredRoom) => {
    for (const s of io.sockets.adapter.rooms.get(room.code) ?? []) {
      const sock = io.sockets.sockets.get(s);
      if (sock?.data.playerId) sock.emit('room:state', manager.view(room, sock.data.playerId));
    }
    persist(room);
  };

  const bind = (socket: Socket<ClientToServer, ServerToClient, {}, SocketData>, room: StoredRoom, playerId: string) => {
    if (socket.data.code && socket.data.playerId) unbind(socket);
    socket.data.code = room.code;
    socket.data.playerId = playerId;
    socket.join(room.code);
    manager.online.set(playerId, (manager.online.get(playerId) ?? 0) + 1);
  };

  const unbind = (socket: Socket<ClientToServer, ServerToClient, {}, SocketData>) => {
    const { code, playerId } = socket.data;
    if (!code || !playerId) return;
    socket.leave(code);
    const n = (manager.online.get(playerId) ?? 1) - 1;
    if (n <= 0) manager.online.delete(playerId);
    else manager.online.set(playerId, n);
    socket.data.code = undefined;
    socket.data.playerId = undefined;
    const room = manager.rooms.get(code);
    if (room) broadcast(room);
  };

  io.on('connection', (socket) => {
    // Pembatas laju sederhana: maks 30 event / 5 detik per koneksi
    let bucket = 0;
    const resetBucket = setInterval(() => (bucket = 0), 5000);

    const handle = <A extends unknown[]>(fn: (...args: A) => unknown) =>
      (...args: A) => {
        const ack = args[args.length - 1];
        const reply = typeof ack === 'function' ? (ack as (r: unknown) => void) : () => {};
        if (++bucket > 30) return reply({ ok: false, error: 'Terlalu banyak permintaan. Tunggu sebentar.' });
        try {
          const out = fn(...args);
          reply({ ok: true, ...(out && typeof out === 'object' ? out : {}) });
        } catch (e) {
          if (e instanceof RoomError) reply({ ok: false, error: e.message });
          else {
            console.error('[pathopoly] error:', e);
            reply({ ok: false, error: 'Terjadi kesalahan server.' });
          }
        }
      };

    const myRoom = () => {
      const { code, playerId } = socket.data;
      if (!code || !playerId) throw new RoomError('Kamu belum bergabung ke room.');
      const room = manager.rooms.get(code);
      if (!room) throw new RoomError('Room sudah tidak tersedia.');
      return { room, playerId };
    };

    socket.on(
      'room:create',
      handle((p: any) => {
        const { room, member } = manager.create(p ?? {});
        bind(socket, room, member.id);
        broadcast(room);
        if (log) console.log(`[pathopoly] room ${room.code} dibuat`);
        return { code: room.code, playerId: member.id, token: member.token };
      }),
    );
    socket.on(
      'room:join',
      handle((p: any) => {
        const { room, member } = manager.join(p?.code, p ?? {});
        bind(socket, room, member.id);
        broadcast(room);
        return { code: room.code, playerId: member.id, token: member.token };
      }),
    );
    socket.on(
      'room:resume',
      handle((p: any) => {
        const { room, member } = manager.resume(p?.code, p?.token);
        bind(socket, room, member.id);
        broadcast(room);
        return { code: room.code, playerId: member.id };
      }),
    );
    socket.on(
      'room:update',
      handle((p: any) => {
        const { room, playerId } = myRoom();
        manager.updateRoom(room, playerId, p ?? {});
        broadcast(room);
      }),
    );
    socket.on(
      'room:profile',
      handle((p: any) => {
        const { room, playerId } = myRoom();
        manager.updateProfile(room, playerId, p ?? {});
        broadcast(room);
      }),
    );
    socket.on(
      'room:start',
      handle(() => {
        const { room, playerId } = myRoom();
        manager.start(room, playerId);
        broadcast(room);
      }),
    );
    socket.on(
      'room:kick',
      handle((p: any) => {
        const { room, playerId } = myRoom();
        manager.kick(room, playerId, String(p?.playerId ?? ''));
        // Putuskan soket pemain yang dikeluarkan dari lobby
        if (room.status === 'lobby') {
          for (const s of io.sockets.adapter.rooms.get(room.code) ?? []) {
            const sock = io.sockets.sockets.get(s);
            if (sock && sock.data.playerId === p?.playerId) {
              sock.emit('room:closed', { reason: 'Kamu dikeluarkan dari room oleh host.' });
              unbind(sock);
            }
          }
        }
        broadcast(room);
      }),
    );
    socket.on(
      'room:leave',
      handle(() => {
        const { room, playerId } = myRoom();
        const res = manager.leave(room, playerId);
        unbind(socket);
        if (res === 'deleted') store.remove(room.code).catch(() => {});
        else broadcast(room);
      }),
    );
    socket.on(
      'room:rematch',
      handle(() => {
        const { room, playerId } = myRoom();
        manager.rematch(room, playerId);
        broadcast(room);
      }),
    );
    socket.on(
      'game:action',
      handle((p: any) => {
        const { room, playerId } = myRoom();
        manager.act(room, playerId, p?.action);
        broadcast(room);
      }),
    );

    socket.on('disconnect', () => {
      clearInterval(resetBucket);
      unbind(socket);
    });
  });

  // Bersihkan room yang tidak aktif > 24 jam
  const sweeper = setInterval(() => {
    for (const code of manager.sweep(24 * 60 * 60 * 1000)) store.remove(code).catch(() => {});
  }, 10 * 60 * 1000);

  await new Promise<void>((resolve) => server.listen(port, resolve));
  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : port;
  if (log) console.log(`[pathopoly] server berjalan di http://localhost:${actualPort}`);

  const close = async () => {
    clearInterval(sweeper);
    for (const [code, t] of saveTimers) {
      clearTimeout(t);
      const r = manager.rooms.get(code);
      if (r) await store.save(r).catch(() => {});
    }
    io.close();
    await new Promise<void>((r) => server.close(() => r()));
  };
  return { port: actualPort, manager, io, close };
}

// Jalankan langsung (bukan saat diimpor oleh tes)
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  startServer().then(({ close }) => {
    const stop = () => close().finally(() => process.exit(0));
    process.on('SIGTERM', stop);
    process.on('SIGINT', stop);
  });
}
