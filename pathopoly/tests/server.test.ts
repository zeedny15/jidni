import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as connect, type Socket } from 'socket.io-client';
import { startServer } from '../server/index';
import { MemoryStore } from '../server/store';
import type { RoomView } from '../src/shared/protocol';

let srv: Awaited<ReturnType<typeof startServer>>;
let url = '';

beforeAll(async () => {
  srv = await startServer({ port: 0, store: new MemoryStore(), staticDir: null, log: false });
  url = `http://localhost:${srv.port}`;
});
afterAll(async () => {
  await srv.close();
});

type Client = { s: Socket; last: RoomView | null; call: (ev: string, p?: unknown) => Promise<any>; waitFor: (pred: (r: RoomView) => boolean) => Promise<RoomView> };

function client(): Promise<Client> {
  return new Promise((resolve) => {
    const s = connect(url, { transports: ['websocket'], forceNew: true });
    const c: Client = {
      s,
      last: null,
      call: (ev, p = {}) => new Promise((r) => s.emit(ev as any, p, r)),
      waitFor: (pred) =>
        new Promise((r) => {
          if (c.last && pred(c.last)) return r(c.last);
          const h = (v: RoomView) => {
            if (pred(v)) {
              s.off('room:state', h);
              r(v);
            }
          };
          s.on('room:state', h);
        }),
    };
    s.on('room:state', (v: RoomView) => (c.last = v));
    s.on('connect', () => resolve(c));
  });
}

describe('Server multiplayer (Socket.IO)', () => {
  it('membuat room, bergabung lewat kode, sinkron, dan menolak tindakan tidak sah', async () => {
    const a = await client();
    const b = await client();
    const created = await a.call('room:create', { name: 'Andi', avatar: '🧑‍⚕️', pawn: 'stetoskop', maxPlayers: 2, settings: { answerMode: 'examiner' } });
    expect(created.ok).toBe(true);
    expect(created.code).toMatch(/^[A-Z2-9]{5}$/);

    const bad = await b.call('room:join', { code: 'ZZZZZ', name: 'Budi', avatar: '👩‍⚕️', pawn: 'kapsul' });
    expect(bad.ok).toBe(false);

    // Pion yang sama otomatis diganti dengan pion yang masih tersedia
    const joined = await b.call('room:join', { code: created.code.toLowerCase(), name: 'Budi', avatar: '👩‍⚕️', pawn: 'stetoskop' });
    expect(joined.ok).toBe(true);
    const lobby = await a.waitFor((r) => r.members.length === 2);
    expect(new Set(lobby.members.map((m) => m.pawn)).size).toBe(2);

    // Room penuh
    const c = await client();
    expect((await c.call('room:join', { code: created.code, name: 'Cici', avatar: '🦊', pawn: 'spuit' })).ok).toBe(false);

    // Hanya host yang dapat memulai
    expect((await b.call('room:start')).ok).toBe(false);
    expect((await a.call('room:start')).ok).toBe(true);
    const started = await b.waitFor((r) => r.status === 'playing');
    expect(started.game!.players.every((p) => p.coins === 1500)).toBe(true);

    // Lempar urutan sampai ditentukan
    for (let k = 0; k < 20; k++) {
      const g = a.last!.game!;
      if (g.stage !== 'initialRoll') break;
      for (const [cl, id] of [[a, created.playerId], [b, joined.playerId]] as const) {
        if (cl.last!.game!.orderRolls[id] === null) await cl.call('game:action', { action: { type: 'ROLL_ORDER' } });
      }
      await a.waitFor((r) => r.game!.seq >= g.seq);
    }
    const g = (await a.waitFor((r) => r.game!.stage === 'preRoll')).game!;
    const currentId = g.players[g.current].id;
    const [cur, other] = currentId === created.playerId ? [a, b] : [b, a];

    // Pemain yang bukan gilirannya tidak bisa melempar dadu
    const spoof = await other.call('game:action', { action: { type: 'ROLL' } });
    expect(spoof).toEqual({ ok: false, error: 'Bukan giliranmu.' });
    // Tindakan berbentuk aneh ditolak
    expect((await cur.call('game:action', { action: { type: 'GIVE_ME_MONEY', amount: 9999 } })).ok).toBe(false);
    expect((await cur.call('game:action', { action: { type: 'BUILD', square: 'x' } })).ok).toBe(false);
    // Bukan host tidak dapat menjeda
    const nonHost = cur === a ? b : a;
    if (nonHost === b) expect((await b.call('game:action', { action: { type: 'PAUSE' } })).ok).toBe(false);

    // Tindakan sah tersinkron ke kedua klien
    const before = cur.last!.game!.seq;
    expect((await cur.call('game:action', { action: { type: 'ROLL' } })).ok).toBe(true);
    const va = await a.waitFor((r) => r.game!.seq > before);
    const vb = await b.waitFor((r) => r.game!.seq > before);
    expect(va.game!.seq).toBe(vb.game!.seq);
    expect(va.game!.players.map((p) => [p.position, p.coins])).toEqual(vb.game!.players.map((p) => [p.position, p.coins]));
    // Urutan tumpukan kartu tidak dikirim ke klien
    expect(va.game!.chanceDeck.every((x) => x === 0)).toBe(true);

    // Reconnect dengan token (misalnya setelah halaman dimuat ulang)
    b.s.disconnect();
    await a.waitFor((r) => r.members.some((m) => m.id === joined.playerId && !m.connected));
    const b2 = await client();
    const resumed = await b2.call('room:resume', { code: created.code, token: joined.token });
    expect(resumed).toMatchObject({ ok: true, playerId: joined.playerId });
    const again = await a.waitFor((r) => r.members.every((m) => m.connected));
    expect(again.status).toBe('playing');
    // Token palsu ditolak
    const c2 = await client();
    expect((await c2.call('room:resume', { code: created.code, token: 'x'.repeat(48) })).ok).toBe(false);

    for (const x of [a, b2, c, c2]) x.s.disconnect();
  });

  it('memvalidasi profil dan jumlah pemain', async () => {
    const a = await client();
    expect((await a.call('room:create', { name: '', avatar: '🧑‍⚕️', pawn: 'stetoskop', maxPlayers: 4, settings: {} })).ok).toBe(false);
    expect((await a.call('room:create', { name: 'A', avatar: '🧑‍⚕️', pawn: 'stetoskop', maxPlayers: 7, settings: {} })).ok).toBe(false);
    expect((await a.call('room:create', { name: 'A', avatar: 'X', pawn: 'stetoskop', maxPlayers: 4, settings: {} })).ok).toBe(false);
    const r = await a.call('room:create', { name: '<b>Andi</b>', avatar: '🧑‍⚕️', pawn: 'stetoskop', maxPlayers: 6, settings: { mode: 'short', shortMinutes: 45 } });
    expect(r.ok).toBe(true);
    const v = await a.waitFor((x) => x.code === r.code);
    expect(v.members[0].name).toBe('bAndi/b');
    expect(v.settings).toMatchObject({ mode: 'short', shortMinutes: 45 });
    a.s.disconnect();
  });

  it('room 6 pemain dapat dimulai', async () => {
    const host = await client();
    const r = await host.call('room:create', { name: 'H', avatar: '🧑‍⚕️', pawn: 'stetoskop', maxPlayers: 6, settings: {} });
    const others: Client[] = [];
    for (let i = 0; i < 5; i++) {
      const c = await client();
      expect((await c.call('room:join', { code: r.code, name: 'P' + i, avatar: '🦊', pawn: 'kapsul' })).ok).toBe(true);
      others.push(c);
    }
    expect((await host.call('room:start')).ok).toBe(true);
    const v = await host.waitFor((x) => x.status === 'playing');
    expect(v.game!.players).toHaveLength(6);
    expect(new Set(v.game!.players.map((p) => p.pawn)).size).toBe(6);
    for (const c of [host, ...others]) c.s.disconnect();
  });
});

describe('CORS untuk frontend di domain lain', () => {
  it('/healthz mengirim Access-Control-Allow-Origin hanya untuk origin yang diizinkan', async () => {
    const s2 = await startServer({ port: 0, store: new MemoryStore(), staticDir: null, log: false, corsOrigin: ['https://zeedny15.github.io'] });
    try {
      const base = `http://localhost:${s2.port}/healthz`;
      const ok = await fetch(base, { headers: { Origin: 'https://zeedny15.github.io' } });
      expect(ok.headers.get('access-control-allow-origin')).toBe('https://zeedny15.github.io');
      expect((await ok.json()).ok).toBe(true);
      const bad = await fetch(base, { headers: { Origin: 'https://evil.example' } });
      expect(bad.headers.get('access-control-allow-origin')).toBeNull();
    } finally {
      await s2.close();
    }
    // tanpa CORS_ORIGIN: semua origin boleh membaca status server
    const open = await fetch(`${url}/healthz`, { headers: { Origin: 'https://siapa.saja' } });
    expect(open.headers.get('access-control-allow-origin')).toBe('*');
  });
});
