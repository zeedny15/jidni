import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { Jarvis, PASSWORD, ROOT, fixture, sleep, suite } from "./lib.mjs";

const j = await Jarvis.start();
const { document, find } = await j.ready();

/** Every handler that exists in the source, so a new route cannot be forgotten. */
function routes(dir = path.join(ROOT, "src/app/api"), at = "") {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.isDirectory()) return routes(path.join(dir, e.name), `${at}/${e.name}`);
    const source = readFileSync(path.join(dir, e.name), "utf8");
    return [...source.matchAll(/export const (GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => ({ method: m[1], route: at.slice(1) }));
  });
}
const OPEN = new Set(["auth/state", "auth/setup", "auth/login", "auth/logout", "health"]);

await suite("keamanan", j, {
  "setiap rute tertutup tanpa sesi": async () => {
    const list = routes().filter((r) => !OPEN.has(r.route));
    assert.ok(list.length > 50, `only ${list.length} handlers found`);
    for (const { method, route } of list) {
      const address = route.replace("[...key]", "documents/x/original.pdf").replace(/\[\w+\]/g, "apa_saja");
      for (const cookie of ["", "jarvis_session=0.9999999999.palsu"]) {
        const r = await fetch(`${j.base}/api/${address}`, { method, headers: { cookie, "content-type": "application/json" }, body: method === "GET" ? undefined : "{}" });
        assert.equal(r.status, 401, `${method} ${route} answered ${r.status}`);
      }
    }
  },
  "halaman mengalihkan pengunjung ke layar masuk": async () => {
    for (const p of ["/", "/library", `/documents/${document.id}`, `/studio/${find("narrative").id}`, "/settings"]) {
      const r = await fetch(j.base + p, { redirect: "manual" });
      assert.ok([302, 303, 307, 308].includes(r.status) && r.headers.get("location").includes("/login"), `${p} ${r.status} ${r.headers.get("location")}`);
    }
  },
  "permintaan tulis lintas situs ditolak": async () => {
    for (const headers of [{ "sec-fetch-site": "cross-site" }, { origin: "https://jahat.example" }]) {
      const r = await j.api("projects", { json: { name: "x" }, headers, raw: true });
      assert.equal(r.status, 403);
    }
    assert.equal((await j.api("projects")).length, 0);
  },
  "kepemilikan hanya bisa diambil sekali": async () => {
    const r = await j.api("auth/setup", { json: { name: "Lain", password: "sandi-lain-123" }, raw: true });
    assert.equal(r.status, 409);
  },
  "berkas tidak bisa keluar dari ruang simpan": async () => {
    for (const p of ["files/..%2f..%2f..%2fetc%2fpasswd", "files/%2e%2e/%2e%2e/package.json", "files/documents/..%2f..%2fsecret.key", "files/documents//etc/passwd"]) {
      const r = await j.api(p, { raw: true });
      assert.ok(r.status >= 400 && r.status < 500, `${p} answered ${r.status}`);
    }
  },
  "kunci tidak pernah dikirim ke peramban": async () => {
    const page = await j.page();
    const seen = [];
    page.on("response", async (r) => seen.push(await r.text().catch(() => "")));
    await page.open("/settings");
    await page.open("/");
    await sleep(300);
    assert.ok(seen.length > 10);
    assert.ok(!seen.some((t) => t.includes("sk-ant-uji")));
  },
  "HTML berbahaya di dalam materi tidak dijalankan": async () => {
    const a = await j.api(`artifacts/${find("narrative").id}`);
    await j.api(`sections/${a.sections[1].id}`, { method: "PATCH", json: { content: 'Aman <img src=x onerror="window.bobol=1"><script>window.bobol=1</script> [klik](javascript:window.bobol=1)\n\n```mermaid\nflowchart LR\n  A["<img src=x onerror=window.bobol=1>"] --> B\n  click A "javascript:window.bobol=1"\n```' } });
    const page = await j.page();
    await page.open(`/studio/${a.id}`);
    await page.getByText("Aman").first().waitFor();
    await sleep(1500);
    assert.equal(await page.evaluate(() => window.bobol), undefined);
    assert.equal(await page.locator('a[href^="javascript"]').count(), 0);
    const html = await (await j.api(`artifacts/${a.id}/export`, { json: { format: "html", diagrams: [] }, raw: true })).text();
    assert.ok(!/<script|onerror="window|href="javascript/i.test(html), "the HTML export holds active content");
  },
  "unggahan yang rusak ditolak dengan pesan jelas": async () => {
    const send = (name, body) => j.api(`documents?name=${encodeURIComponent(name)}`, { body, raw: true });
    const program = await send("program.exe", Buffer.from("MZ\x90\0\x03palsu"));
    assert.ok([415, 422].includes(program.status), String(program.status));
    assert.match((await program.json()).error.message, /PDF|DOCX|didukung/i);
    assert.equal((await send("kosong.pdf", Buffer.alloc(0))).status, 422);
    const { job } = await (await send("rusak.pdf", Buffer.from("%PDF-1.7\nini bukan isi pdf yang benar"))).json();
    const failed = await j.job(job.id, ["failed"]);
    assert.ok(failed.error && !/at \w+ \(|undefined/.test(failed.error), failed.error);
  },
  "berkas yang sama tidak disimpan dua kali": async () => {
    const { readFile } = await import("node:fs/promises");
    const body = await readFile(fixture("otot.docx"));
    const first = await j.api("documents?name=otot.docx", { body });
    const again = await j.api("documents?name=salinan.docx", { body });
    assert.equal(again.duplicate, true);
    assert.equal(again.document.id, first.document.id);
    await j.job(first.job.id);
  },
  "gangguan Claude tampil sebagai galat yang bisa diulang": async () => {
    j.stub.state.failNext = { status: 400, type: "invalid_request_error" };
    const page = await j.page();
    await page.open("/assistant");
    const box = page.getByRole("textbox").first();
    await box.fill("Apa itu surfaktan pada alveolus?");
    await box.press("Enter");
    const retry = page.getByRole("button", { name: "Coba lagi" });
    await retry.waitFor();
    await retry.click();
    await page.getByText("Surfaktan menurunkan tegangan").waitFor();
  },
  "ganti sandi mengeluarkan perangkat lain": async () => {
    const old = j.cookie;
    await j.api("auth/password", { json: { current: PASSWORD, next: "sandi-baru-456" } });
    const r = await fetch(`${j.base}/api/documents`, { headers: { cookie: old } });
    assert.equal(r.status, 401);
    assert.ok((await j.api("documents")).length);
  },
  "tebakan sandi berulang ditahan": async () => {
    const codes = [];
    for (let i = 0; i < 14; i++) codes.push((await j.api("auth/login", { json: { password: `salah-${i}-xxxx` }, raw: true })).status);
    assert.ok(codes.includes(429), codes.join());
  },
});
