import { mkdir } from "node:fs/promises";
import path from "node:path";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { drizzle as drizzleLite, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate as migrateLite } from "drizzle-orm/pglite/migrator";
import { env } from "../env";
import * as schema from "./schema";

/**
 * One SQL dialect, two hosts: an embedded PostgreSQL (PGlite) that needs no
 * setup, or any PostgreSQL with pgvector (Supabase, Neon, RDS…) through DATABASE_URL.
 */
export type Db = PgliteDatabase<typeof schema>;

const migrationsFolder = path.join(process.cwd(), "drizzle");

async function openPostgres(url: string): Promise<Db> {
  const { Pool } = await import("pg");
  const local = /@(localhost|127\.0\.0\.1|db|postgres)[:/]/.test(url);
  const pool = new Pool({
    connectionString: url,
    max: 8,
    ssl: local || !env.databaseSsl ? undefined : { rejectUnauthorized: true },
  });
  await pool.query("create extension if not exists vector");
  const db = drizzlePg(pool, { schema });
  await migratePg(db, { migrationsFolder });
  return db as unknown as Db;
}

async function openEmbedded(): Promise<Db> {
  const [{ PGlite }, { vector }] = await Promise.all([
    import("@electric-sql/pglite"),
    import("@electric-sql/pglite-pgvector"),
  ]);
  const dir = path.join(env.dataDir, "db");
  await mkdir(dir, { recursive: true });
  const client = await PGlite.create({ dataDir: dir, extensions: { vector } });
  await client.exec("create extension if not exists vector");
  const db = drizzleLite(client, { schema });
  await migrateLite(db, { migrationsFolder });
  return db;
}

const store = globalThis as { __jarvisDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  store.__jarvisDb ??= (env.databaseUrl ? openPostgres(env.databaseUrl) : openEmbedded()).catch((error) => {
    store.__jarvisDb = undefined;
    throw error;
  });
  return store.__jarvisDb;
}

export * as t from "./schema";
