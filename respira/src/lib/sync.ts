import type { SupabaseClient } from "@supabase/supabase-js";
import { emptyLearner, pickLearner, useStore, type Learner } from "./store";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL, KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const SYNC_ON = !!URL && !!KEY;
let client: Promise<SupabaseClient> | null = null;
/** Pustaka Supabase hanya diunduh bila sinkronisasi dikonfigurasi. */
export const supa = () => (client ??= import("@supabase/supabase-js").then((m) => m.createClient(URL!, KEY!)));

const uniq = <T,>(a: T[], key: (x: T) => string, t: (x: T) => number, n: number) => [...new Map([...a].sort((x, y) => t(x) - t(y)).map((x) => [key(x), x])).values()].sort((x, y) => t(y) - t(x)).slice(0, n);
/** Gabungan dua catatan belajar. Tidak ada kegiatan yang hilang, sehingga penghapusan di satu perangkat tidak ikut terhapus di perangkat lain. */
export function mergeLearner(a: Learner, b: Partial<Learner>): Learner {
  const r = { ...emptyLearner(), ...b }, out = emptyLearner();
  out.name = a.name || r.name;
  for (const s of [r.visits, a.visits]) for (const [k, v] of Object.entries(s)) { const o = out.visits[k]; out.visits[k] = o ? { n: Math.max(o.n, v.n), last: Math.max(o.last, v.last) } : v; }
  for (const s of [r.done, a.done]) for (const [k, v] of Object.entries(s)) out.done[k] = Math.min(out.done[k] ?? Infinity, v);
  for (const s of [r.structures, a.structures]) for (const [k, v] of Object.entries(s)) out.structures[k] = Math.max(out.structures[k] ?? 0, v);
  out.bookmarks = uniq([...r.bookmarks, ...a.bookmarks], (x) => x.href, (x) => x.t, 200);
  out.history = uniq([...r.history, ...a.history], (x) => `${x.t}|${x.href}`, (x) => x.t, 120);
  out.sims = uniq([...r.sims, ...a.sims], (x) => `${x.t}|${x.label}`, (x) => x.t, 60);
  out.practice = uniq([...r.practice, ...a.practice], (x) => String(x.t), (x) => x.t, 100);
  for (const k of new Set([...Object.keys(r.annots), ...Object.keys(a.annots)])) out.annots[k] = [...new Map([...(r.annots[k] ?? []), ...(a.annots[k] ?? [])].map((x) => [x.id, x])).values()];
  return out;
}
export async function pushState() {
  const db = await supa(), { data } = await db.auth.getUser();
  if (!data.user) return false;
  const { error } = await db.from("respira_state").upsert({ user_id: data.user.id, data: pickLearner(useStore.getState()) });
  if (error) throw new Error(error.message);
  return true;
}
export async function pullState() {
  const db = await supa(), { data: u } = await db.auth.getUser();
  if (!u.user) return false;
  const { data, error } = await db.from("respira_state").select("data").eq("user_id", u.user.id).maybeSingle();
  if (error) throw new Error(error.message);
  if (data?.data) useStore.getState().load(mergeLearner(pickLearner(useStore.getState()), data.data as Partial<Learner>));
  return true;
}
/** Tarik sekali setelah masuk, lalu dorong perubahan dengan jeda. */
export function startSync(onErr: (m: string) => void) {
  let stop = () => {}, dead = false;
  (async () => {
    try {
      if (!(await pullState()) || dead) return;
      await pushState();
      let t: ReturnType<typeof setTimeout> | undefined, prev = JSON.stringify(pickLearner(useStore.getState()));
      const un = useStore.subscribe((s) => { const now = JSON.stringify(pickLearner(s)); if (now === prev) return; prev = now; clearTimeout(t); t = setTimeout(() => pushState().catch((e: Error) => onErr(e.message)), 4000); });
      stop = () => { un(); clearTimeout(t); };
    } catch (e) { onErr((e as Error).message); }
  })();
  return () => { dead = true; stop(); };
}
