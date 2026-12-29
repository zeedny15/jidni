// Shared by the browser tests: starts a private JARVIS (own port, own data
// folder) that talks to the protocol stub, and opens browsers on it.
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import os from "node:os";
import path from "node:path";
import { startClaudeStub } from "../stub/claude.mjs";
import { GEMINI_KEY, startGeminiStub } from "../stub/gemini.mjs";

export const ROOT = path.resolve(import.meta.dirname, "../..");
export const PASSWORD = "sandi-uji-123";
export const KEY = "sk-ant-uji";
export { GEMINI_KEY };
export const fixture = (name) => path.join(ROOT, "tests/fixtures", name);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const freePort = () =>
  new Promise((resolve) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

function browsers() {
  try {
    return createRequire(import.meta.url)("playwright");
  } catch {
    console.error("Uji peramban memerlukan Playwright: npm i -D playwright && npx playwright install chromium");
    process.exit(2);
  }
}

export class Jarvis {
  browsers = new Map();
  static async start({ key = KEY } = {}) {
    const j = new Jarvis();
    j.dir = await mkdtemp(path.join(os.tmpdir(), "jarvis-e2e-"));
    j.stub = await startClaudeStub();
    j.gemini = await startGeminiStub();
    j.port = await freePort();
    j.base = `http://localhost:${j.port}`;
    j.key = key;
    j.cookie = "";
    j.log = "";
    await j.boot();
    return j;
  }
  async boot() {
    const standalone = process.env.JARVIS_E2E_STANDALONE;
    const env = { ...process.env, NODE_ENV: "production", PORT: String(this.port), HOSTNAME: "127.0.0.1", JARVIS_DATA_DIR: this.dir, ANTHROPIC_BASE_URL: this.stub.url, ANTHROPIC_API_KEY: this.key ?? "", GEMINI_BASE_URL: this.gemini.url, GEMINI_API_KEY: "" };
    this.child = standalone
      ? spawn(process.execPath, [path.join(standalone, "server.js")], { cwd: standalone, env })
      : spawn(process.execPath, [path.join(ROOT, "node_modules/next/dist/bin/next"), "start", "-p", String(this.port), "--keepAliveTimeout", "120000"], { cwd: ROOT, env });
    for (const s of [this.child.stdout, this.child.stderr]) s.on("data", (d) => (this.log += d));
    for (let i = 0; i < 150; i++) {
      if (await fetch(`${this.base}/api/health`).then((r) => r.ok, () => false)) return;
      await sleep(200);
    }
    throw new Error(`JARVIS did not start\n${this.log}`);
  }
  async kill(signal = "SIGKILL") {
    const gone = new Promise((r) => this.child.once("exit", r));
    this.child.kill(signal);
    await gone;
  }
  async stop() {
    for (const b of await Promise.all(this.browsers.values())) await b.close();
    await this.kill().catch(() => {});
    await this.stub.close();
    await this.gemini.close();
    await rm(this.dir, { recursive: true, force: true });
  }

  /** Talks to the API as the signed-in owner. */
  async api(route, { json, method, body, headers, raw } = {}) {
    const r = await fetch(`${this.base}/api/${route}`, {
      method: method ?? (json !== undefined || body ? "POST" : "GET"),
      headers: { cookie: this.cookie, ...(json !== undefined ? { "content-type": "application/json" } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : body,
    });
    const cookie = r.headers.get("set-cookie");
    if (cookie?.startsWith("jarvis_session=")) this.cookie = cookie.split(";")[0];
    if (raw) return r;
    const text = await r.text();
    if (!r.ok) throw new Error(`${r.status} ${route} ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : null;
  }
  claim() {
    return this.api("auth/setup", { json: { name: "Raka", password: PASSWORD } });
  }
  /** Waits until a job reaches one of the given states. */
  async job(id, wanted = ["done"], seconds = 60) {
    for (let i = 0; i < seconds * 4; i++) {
      const job = (await this.api("jobs")).find((x) => x.id === id);
      if (job && wanted.includes(job.status)) return job;
      if (job?.status === "failed" && !wanted.includes("failed")) throw new Error(`job failed: ${job.error}`);
      await sleep(250);
    }
    throw new Error(`job ${id} did not reach ${wanted}`);
  }
  /** An owner with the respiratory example and all its materials. */
  async ready() {
    await this.claim();
    const { document, job } = await this.api("documents/sample", { method: "POST" });
    await this.job(job.id);
    const artifacts = await this.api("artifacts");
    return { document, artifacts, find: (k) => artifacts.find((a) => a.kind === k || a.mode === k) };
  }

  async contexts() {
    return (await Promise.all(this.browsers.values())).flatMap((b) => b.contexts());
  }

  async page({ width = 1360, height = 850, mobile = false, dark = false, signedIn = true, init, permissions = [], args = [], lang, scale = 1 } = {}) {
    // One browser for each set of flags, so that checks running together never close each other's.
    const flags = args.join(" ");
    if (!this.browsers.has(flags)) this.browsers.set(flags, browsers().chromium.launch({ args }));
    const context = await (await this.browsers.get(flags)).newContext({ viewport: { width, height }, deviceScaleFactor: scale, isMobile: mobile, hasTouch: mobile, colorScheme: dark ? "dark" : "light", locale: "id-ID", timezoneId: "Asia/Jakarta", permissions, acceptDownloads: true });
    const cookies = [];
    if (signedIn) cookies.push({ name: "jarvis_session", value: this.cookie.split("=").slice(1).join("="), url: this.base, httpOnly: true, sameSite: "Lax" });
    if (lang) cookies.push({ name: "jarvis_lang", value: lang, url: this.base });
    await context.addCookies(cookies);
    if (init) await context.addInitScript(init);
    const page = await context.newPage();
    page.setDefaultTimeout(12_000);
    page.problems = [];
    page.on("pageerror", (e) => page.problems.push(`pageerror ${e.message}`));
    page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && page.problems.push(m.text().slice(0, 300)));
    page.open = (route) => page.goto(this.base + route, { waitUntil: "networkidle" });
    return page;
  }
}

/**
 * Runs the named checks one after another; later ones still run when one fails.
 * Checks that only read may run `together`; they then close their own pages.
 */
export async function suite(name, jarvis, checks, together = 1) {
  let failed = 0;
  const queue = Object.entries(checks);
  const run = async ([title, check]) => {
    const started = Date.now();
    try {
      await check();
      console.log(`  ok    ${name}: ${title} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
    } catch (error) {
      failed++;
      console.log(`  GAGAL ${name}: ${title}\n        ${String(error.stack ?? error).split("\n").slice(0, 40).join("\n        ")}`);
      for (const c of await jarvis.contexts()) for (const p of c.pages()) if (process.env.JARVIS_E2E_SHOTS) await p.screenshot({ path: path.join(process.env.JARVIS_E2E_SHOTS, `${name}-${title.replace(/\W+/g, "-").slice(0, 50)}.png`) }).catch(() => {});
    }
    if (together === 1) for (const c of await jarvis.contexts()) await c.close();
  };
  await Promise.all(Array.from({ length: together }, async () => {
    while (queue.length) await run(queue.shift());
  }));
  if (failed && /\[jarvis\]|Error/.test(jarvis.log)) console.log(`  log server ${name}:\n${jarvis.log.slice(-1500)}`);
  await jarvis.stop();
  process.exit(failed ? 1 : 0);
}
