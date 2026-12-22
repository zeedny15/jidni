import { readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { emptyLearner } from "@/lib/store";
import { mergeLearner } from "@/lib/sync";

describe("penggabungan progres", () => {
  const a = { ...emptyLearner(), name: "A", done: { x: 5, y: 2 }, visits: { "/": { n: 3, last: 10 } }, bookmarks: [{ href: "/a", title: "A", kind: "Halaman", t: 1 }] };
  const b = { ...emptyLearner(), name: "B", done: { x: 3, z: 9 }, visits: { "/": { n: 1, last: 20 } }, bookmarks: [{ href: "/a", title: "A", kind: "Halaman", t: 4 }, { href: "/b", title: "B", kind: "Halaman", t: 2 }] };
  it("tidak menghilangkan kegiatan dari sisi mana pun", () => { const m = mergeLearner(a, b); expect(m.done).toEqual({ x: 3, y: 2, z: 9 }); expect(m.name).toBe("A"); expect(m.visits["/"]).toEqual({ n: 3, last: 20 }); expect(m.bookmarks.map((x) => x.href)).toEqual(["/a", "/b"]); });
  it("idempoten dan aman untuk data sebagian", () => { const m = mergeLearner(a, b); expect(mergeLearner(m, m)).toEqual(m); expect(mergeLearner(emptyLearner(), {})).toEqual(emptyLearner()); });
});

describe("migrasi Supabase", () => {
  const U1 = "00000000-0000-0000-0000-000000000001", U2 = "00000000-0000-0000-0000-000000000002";
  let db: PGlite;
  const as = async (uid: string | null, sql: string) => { await db.exec(`reset role; select set_config('request.uid', '${uid ?? ""}', false); set role ${uid ? "authenticated" : "anon"};`); try { return await db.query<Record<string, unknown>>(sql); } finally { await db.exec("reset role"); } };
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
      grant usage on schema auth, public to anon, authenticated; insert into auth.users values ('${U1}'), ('${U2}');`);
    const sql = readFileSync(path.resolve(import.meta.dirname, "../supabase/migrations/0001_respira_state.sql"), "utf8");
    await db.exec(sql); await db.exec(sql); // boleh dijalankan ulang
  });
  it("pemilik dapat menyimpan dan membaca", async () => { await as(U1, `insert into respira_state (user_id, data) values ('${U1}', '{"done":{"x":1}}')`); const r = await as(U1, "select data from respira_state"); expect(r.rows).toEqual([{ data: { done: { x: 1 } } }]); });
  it("pengguna lain dan anonim tidak dapat membaca atau menulis", async () => {
    expect((await as(U2, "select * from respira_state")).rows).toEqual([]);
    await expect(as(U2, `insert into respira_state (user_id, data) values ('${U1}', '{}')`)).rejects.toThrow();
    await as(U2, `update respira_state set data = '{}' where user_id = '${U1}'`); await as(U2, `delete from respira_state where user_id = '${U1}'`);
    expect((await as(U1, "select data from respira_state")).rows).toEqual([{ data: { done: { x: 1 } } }]);
    await expect(as(null, "select * from respira_state")).rejects.toThrow(/permission denied/);
  });
  it("menolak data yang bukan objek", async () => { await expect(as(U1, "update respira_state set data = '[1]'")).rejects.toThrow(/respira_state_object/); });
});
