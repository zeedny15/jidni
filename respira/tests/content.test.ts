import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ACTIVITIES, MODULES, suggest } from "@/data/activities";
import { STRUCTURES } from "@/data/anatomy";
import { CASES_R, CT, XRAY } from "@/data/cases";
import { DISEASES, STAGES } from "@/data/diseases";
import { DISSECTIONS } from "@/data/dissection";
import { DRUGS } from "@/data/drugs";
import { HMETA, SLIDES } from "@/data/histo";
import { LESSONS } from "@/data/lessons";
import { MECHS } from "@/data/mechanisms";
import { MICRO } from "@/data/micro";
import { NAV } from "@/data/nav";
import { REFS } from "@/data/refs";
import { buildSearch } from "@/data/search";
import { SOUNDS } from "@/data/sounds";
import { CASES } from "@/lib/engine/ventilator";
import { PRESETS } from "@/lib/engine/respiratory";

const root = path.resolve(import.meta.dirname, ".."), pub = (p: string) => existsSync(path.join(root, "public", p));
const ids = (a: { id: string }[]) => new Set(a.map((x) => x.id));
const PARAM: Record<string, Record<string, Set<string>>> = {
  "/anatomi": { s: ids(STRUCTURES), d: ids(DISSECTIONS), z: ids(MICRO), mode: new Set(["diseksi", "mikro", "jelajah"]) },
  "/fisiologi": { p: ids(PRESETS) }, "/suara-paru": { i: ids(SOUNDS) }, "/radiologi": { k: ids(CASES_R) },
  "/pertukaran-gas": { k: new Set(["vq", "difusi"]), v: new Set(["normal", "rendah", "tinggi", "pintas", "rugi"]) },
  "/ventilator": { k: ids(CASES) }, "/histopatologi": { i: ids(SLIDES) }, "/farmakologi": { o: ids(DRUGS) },
};
const PAGES = new Set([...NAV.map((n) => n.href), "/sumber", ...DISEASES.map((d) => `/pustaka/${d.id}`)]);
/** Mengembalikan alasan bila tautan internal tidak sah. */
function bad(href: string): string | null {
  const [full, hash] = href.split("#"), [p, q] = full.split("?");
  if (!PAGES.has(p)) return `${href}: halaman tidak ada`;
  if (hash && p.startsWith("/pustaka/") && !STAGES.some(([s]) => s === hash)) return `${href}: tahap tidak ada`;
  const sp = new URLSearchParams(q ?? ""), tab = sp.get("tab");
  for (const [k, v] of sp) {
    if (k === "tab") { if (v !== "materi") return `${href}: tab`; continue; }
    if (k === "m" && tab) { if (!LESSONS.some((l) => l.id === v && `/${l.module}` === p)) return `${href}: materi`; continue; }
    if (!PARAM[p]?.[k]) return `${href}: parameter ${k} tidak dibaca`;
    if (!PARAM[p][k].has(v)) return `${href}: ${k}=${v} tidak ada`;
  }
  return null;
}
/** Semua tautan di dalam data: LinkRef.href dan markup [[/jalur|label]]. */
function links(x: unknown, out: string[] = []): string[] {
  if (typeof x === "string") for (const m of x.matchAll(/\[\[([^|\]]+)\|[^\]]+\]\]/g)) out.push(m[1]);
  else if (Array.isArray(x)) x.forEach((y) => links(y, out));
  else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) if (k === "href" && typeof v === "string") out.push(v); else links(v, out);
  return out;
}

describe("tautan internal", () => {
  const src: [string, unknown][] = [["materi", LESSONS], ["penyakit", DISEASES], ["obat", DRUGS], ["kasus", CASES_R], ["suara", SOUNDS], ["struktur", STRUCTURES], ["preparat", SLIDES], ["preset", PRESETS], ["pencarian", buildSearch()], ["kegiatan", ACTIVITIES]];
  it.each(src)("%s hanya menunjuk halaman dan parameter yang ada", (_, d) => { const l = links(d).filter((h) => h && !/^https?:/.test(h)); expect(l.map(bad).filter(Boolean)).toEqual([]); });
  it("jumlah tautan antarmodul memadai", () => expect(links(DISEASES).length).toBeGreaterThan(100));
});
describe("rujukan", () => {
  const known = ids(REFS), used = (x: unknown, out: string[] = []): string[] => { if (Array.isArray(x)) x.forEach((y) => used(y, out)); else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) if (k === "refs" && Array.isArray(v)) out.push(...v.filter((r) => typeof r === "string")); else used(v, out); return out; };
  it("semua id rujukan terdaftar", () => expect([...new Set(used([LESSONS, DISEASES, DRUGS, CASES_R, SOUNDS, SLIDES]))].filter((r) => !known.has(r))).toEqual([]));
  it("id unik, tahun masuk akal, URL https", () => { expect(known.size).toBe(REFS.length); for (const r of REFS) { expect(r.year, r.id).toBeGreaterThan(1950); expect(r.year, r.id).toBeLessThanOrEqual(2027); if (r.url) expect(r.url, r.id).toMatch(/^https:\/\//); } });
});
describe("kelengkapan isi", () => {
  it("setiap penyakit mengisi sembilan tahap", () => { for (const d of DISEASES) { for (const [s] of STAGES) expect(d.s[s]?.b.length, `${d.id}/${s}`).toBeGreaterThan(0); expect(d.goals.length, d.id).toBeGreaterThan(1); expect(d.key.length, d.id).toBeGreaterThan(1); expect(d.ddx.length, d.id).toBeGreaterThan(1); expect(d.refs.length, d.id).toBeGreaterThan(1); } });
  it("setiap modul laboratorium punya materi lengkap", () => { for (const n of NAV.filter((x) => x.group === "lab")) { const l = LESSONS.find((x) => x.module === n.id); expect(l, n.id).toBeTruthy(); expect(l!.objectives.length).toBeGreaterThan(2); expect(l!.refs.length).toBeGreaterThan(1); } });
  it("setiap obat memakai mekanisme yang ada", () => { for (const d of DRUGS) expect(MECHS[(d as unknown as { mech: string }).mech], d.id).toBeTruthy(); });
  it("setiap preparat punya label di dalam bingkai", () => { for (const s of SLIDES) { expect(s.labels.length, s.id).toBeGreaterThan(1); expect(s.foto || HMETA[s.id], s.id).toBeTruthy(); } });
});
describe("berkas aset", () => {
  it("gambar radiologi, CT, dan preparat tersedia", () => {
    for (const k of Object.keys(XRAY)) expect(pub(`radiology/${k}.webp`), k).toBe(true);
    for (const k of Object.keys(CT)) expect(pub(`radiology/${k}`) || pub(`radiology/${k}.webp`), k).toBe(true);
    for (const s of SLIDES) expect(pub(`histology/${s.id}.webp`) && pub(`histology/${s.id}-ov.webp`), s.id).toBe(true);
  });
  it("audio tersedia dan yang disintesis ditandai", () => { const lst = SOUNDS.map((s) => [s.id, ["m4a", "mp3", "ogg", "wav", "webm"].some((e) => pub(`audio/${s.id}.${e}`))]); expect(lst.filter((x) => !x[1])).toEqual([]); for (const s of SOUNDS.filter((x) => x.synth)) expect(s.source.toLowerCase(), s.id).toContain("sintesis"); });
});
describe("kegiatan dan progres", () => {
  it("daftar kegiatan sama dengan data tiap modul", () => {
    const has = (k: string) => new Set(ACTIVITIES.filter((a) => a.id.startsWith(k + ":")).map((a) => a.id.slice(k.length + 1)));
    const eq: [string, { id: string }[]][] = [["materi", LESSONS], ["diseksi", DISSECTIONS], ["fisio", PRESETS], ["suara", SOUNDS], ["radiologi", CASES_R], ["vent", CASES], ["histo", SLIDES], ["farmasi", DRUGS], ["pustaka", DISEASES]];
    for (const [k, d] of eq) expect(has(k), k).toEqual(ids(d));
    expect(new Set(ACTIVITIES.map((a) => a.module))).toEqual(new Set(MODULES)); expect(ids(ACTIVITIES).size).toBe(ACTIVITIES.length);
  });
  it("saran tidak pernah berisi kegiatan selesai", () => { const d: Record<string, number> = { "fisio:asma": 3, "radiologi:tb": 5, "farmasi:rifampisin": 9 }; const s = suggest(d, 6); expect(s.length).toBe(6); expect(s.some((x) => d[x.a.id])).toBe(false); expect(suggest(Object.fromEntries(ACTIVITIES.map((a) => [a.id, 1])))).toEqual([]); });
});
it("lingkup: tidak ada modul rumah sakit virtual atau arena ujian", () => { const all = readFileSync(path.join(root, "src/data/nav.ts"), "utf8").toLowerCase(); expect(all).not.toMatch(/osce|soca|rumah sakit virtual/); });
