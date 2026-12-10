import fs from 'node:fs/promises';
import path from 'node:path';
import type { StoredRoom } from './rooms';

export interface RoomStore {
  loadAll(): Promise<StoredRoom[]>;
  save(room: StoredRoom): Promise<void>;
  remove(code: string): Promise<void>;
}

/** Penyimpanan berbasis file JSON (default). Cocok untuk server dengan disk persisten. */
export class FileStore implements RoomStore {
  constructor(private dir: string) {}
  async loadAll() {
    await fs.mkdir(this.dir, { recursive: true });
    const out: StoredRoom[] = [];
    for (const f of await fs.readdir(this.dir)) {
      if (!f.endsWith('.json')) continue;
      try {
        out.push(JSON.parse(await fs.readFile(path.join(this.dir, f), 'utf8')));
      } catch {
        /* file rusak diabaikan */
      }
    }
    return out;
  }
  async save(room: StoredRoom) {
    await fs.mkdir(this.dir, { recursive: true });
    const file = path.join(this.dir, `${room.code}.json`);
    const tmp = `${file}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(room));
    await fs.rename(tmp, file);
  }
  async remove(code: string) {
    await fs.rm(path.join(this.dir, `${code}.json`), { force: true });
  }
}

/** Penyimpanan Redis (mis. Upstash/Render Key Value) bila REDIS_URL diatur — state tidak hilang saat server restart. */
export class RedisStore implements RoomStore {
  private client: any;
  constructor(private url: string) {}
  private async c() {
    if (!this.client) {
      const { default: Redis } = await import('ioredis');
      this.client = new (Redis as any)(this.url, { maxRetriesPerRequest: 3, lazyConnect: false });
    }
    return this.client;
  }
  async loadAll() {
    const c = await this.c();
    const codes: string[] = await c.smembers('pathopoly:rooms');
    const out: StoredRoom[] = [];
    for (const code of codes) {
      const raw = await c.get(`pathopoly:room:${code}`);
      if (raw) out.push(JSON.parse(raw));
      else await c.srem('pathopoly:rooms', code);
    }
    return out;
  }
  async save(room: StoredRoom) {
    const c = await this.c();
    await c.set(`pathopoly:room:${room.code}`, JSON.stringify(room), 'EX', 60 * 60 * 48);
    await c.sadd('pathopoly:rooms', room.code);
  }
  async remove(code: string) {
    const c = await this.c();
    await c.del(`pathopoly:room:${code}`);
    await c.srem('pathopoly:rooms', code);
  }
}

export class MemoryStore implements RoomStore {
  async loadAll() {
    return [];
  }
  async save() {}
  async remove() {}
}
