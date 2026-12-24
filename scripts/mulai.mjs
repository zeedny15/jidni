// Dijalankan oleh "Mulai JARVIS": memasang, membangun, dan menyalakan JARVIS,
// lalu membagikannya ke HP dan tablet pemilik lewat Tailscale (gratis).
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
process.chdir(root);
const windows = process.platform === "win32";
const mac = process.platform === "darwin";
const dataDir = path.resolve(process.env.JARVIS_DATA_DIR?.trim() || "data");
const linkFile = path.join(dataDir, "link.json");
const PORTS = Array.from({ length: 11 }, (_, i) => 3000 + i);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (...lines) => console.log(lines.map((l) => (l ? `  ${l}` : "")).join("\n"));
const stop = (...lines) => {
  say("", ...lines, "");
  process.exit(1);
};

function open(url) {
  if (process.env.JARVIS_NO_BROWSER) return;
  const [command, args] = windows ? ["cmd", ["/c", "start", "", url]] : mac ? ["open", [url]] : ["xdg-open", [url]];
  spawn(command, args, { stdio: "ignore", detached: true, windowsHide: true })
    .on("error", () => {})
    .unref();
}

/** Runs a step with its own output on screen; true when it succeeded. */
const step = (command, args, options) =>
  new Promise((resolve) => {
    spawn(command, args, { stdio: "inherit", ...options })
      .on("error", () => resolve(false))
      .on("exit", (code) => resolve(code === 0));
  });

/* ---------- pasang dan bangun, hanya bila ada yang berubah ---------- */

function fingerprint(entries) {
  const hash = createHash("sha256").update(process.version + process.platform + process.arch);
  const add = (file) => {
    if (!existsSync(file)) return;
    hash.update(file.replaceAll("\\", "/")).update(readFileSync(file));
  };
  for (const entry of entries) {
    if (entry.endsWith("/")) for (const f of readdirSync(entry, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.join(f.parentPath, f.name)).sort()) add(f);
    else add(entry);
  }
  return hash.digest("hex");
}
const stamped = (file, value) => existsSync(file) && readFileSync(file, "utf8") === value;

async function prepare() {
  const packages = fingerprint(["package-lock.json"]);
  const packagesStamp = path.join("node_modules", ".jarvis");
  if (!stamped(packagesStamp, packages)) {
    say("Memasang komponen. Hanya sekali, beberapa menit, perlu internet.", "");
    // npm is a script on Windows, so it needs a shell there. The skipped download is for graphics cards JARVIS does not use.
    if (!(await step("npm", ["ci", "--no-audit", "--no-fund"], { shell: windows, env: { ...process.env, ONNXRUNTIME_NODE_INSTALL: "skip" } }))) stop("Pemasangan gagal. Periksa koneksi internet, lalu buka “Mulai JARVIS” lagi.");
    await writeFile(packagesStamp, packages);
  }
  const code = fingerprint(["package-lock.json", "next.config.ts", "tsconfig.json", "postcss.config.mjs", "src/"]);
  const codeStamp = path.join(".next", "jarvis.stamp");
  if (!stamped(codeStamp, code) || !existsSync(path.join(".next", "BUILD_ID"))) {
    say("", "Menyiapkan JARVIS. Hanya sekali, satu sampai beberapa menit.", "");
    const next = path.join("node_modules", "next", "dist", "bin", "next");
    if (!(await step(process.execPath, [path.join("scripts", "copy-assets.mjs")])) || !(await step(process.execPath, [next, "build"]))) stop("Penyiapan gagal. Kirim tulisan di atas ke Claude supaya bisa diperiksa.");
    await writeFile(codeStamp, code);
  }
}

/* ---------- server ---------- */

const answers = (url, ms = 3000) => fetch(`${url}/api/health`, { signal: AbortSignal.timeout(ms), redirect: "error" }).then((r) => r.ok && r.headers.get("x-jarvis") === "1", () => false);
const free = (port) =>
  new Promise((resolve) => {
    const s = createServer()
      .once("error", () => resolve(false))
      .listen(port, "127.0.0.1", () => s.close(() => resolve(true)));
  });

async function startServer() {
  for (const port of PORTS) {
    if (await answers(`http://127.0.0.1:${port}`)) {
      open(`http://localhost:${port}`);
      stop(`JARVIS sudah menyala di http://localhost:${port}.`, "Jendela ini boleh ditutup. Untuk mematikan JARVIS, tutup jendela “Mulai JARVIS” yang pertama.");
    }
    if (!(await free(port))) continue;
    // Only this computer can reach the server directly; other devices go through Tailscale.
    // Idle connections outlive Tailscale's own limit, so it never sends a request into one that is just closing.
    const child = spawn(process.execPath, [path.join("node_modules", "next", "dist", "bin", "next"), "start", "-H", "127.0.0.1", "-p", String(port), "--keepAliveTimeout", "120000"], {
      stdio: ["ignore", "ignore", "inherit"],
      env: { ...process.env, NODE_ENV: "production" },
    });
    let gone = false;
    child.on("exit", () => (gone = true));
    for (let i = 0; i < 240 && !gone; i++) {
      if (await answers(`http://127.0.0.1:${port}`)) return { child, port };
      await sleep(500);
    }
    child.kill();
    stop("JARVIS tidak mau menyala. Kirim tulisan di atas ke Claude supaya bisa diperiksa.");
  }
  stop("Port 3000 sampai 3010 sedang dipakai program lain. Tutup salah satunya, lalu coba lagi.");
}

/* ---------- Tailscale ---------- */

const places = [
  process.env.JARVIS_TAILSCALE,
  windows && path.join(process.env.ProgramFiles ?? "C:\\Program Files", "Tailscale", "tailscale.exe"),
  mac && "/Applications/Tailscale.app/Contents/MacOS/Tailscale",
  mac && "/usr/local/bin/tailscale",
  mac && "/opt/homebrew/bin/tailscale",
  "tailscale",
].filter(Boolean);

function run(command, args, { onText, seconds = 20 } = {}) {
  return new Promise((resolve) => {
    let text = "";
    // The Mac app only acts as a command-line tool when it is told to.
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true, env: { ...process.env, TAILSCALE_BE_CLI: "1" } });
    const timer = setTimeout(() => child.kill(), seconds * 1000);
    for (const s of [child.stdout, child.stderr])
      s.setEncoding("utf8").on("data", (d) => {
        text += d;
        onText?.(text);
      });
    child.on("error", (error) => (clearTimeout(timer), resolve({ missing: error.code === "ENOENT", ok: false, text })));
    child.on("close", (code) => (clearTimeout(timer), resolve({ ok: code === 0, text })));
  });
}
const json = (text) => {
  try {
    return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  } catch {
    return null;
  }
};

async function findTailscale() {
  for (const place of places) {
    if (path.isAbsolute(place) && !existsSync(place)) continue;
    if (!(await run(place, ["version"])).missing) return place;
  }
}

/** The HTTPS port to share on: never one that already serves something of the user's own. */
function pickPort(config, host, port) {
  const ours = new Set(PORTS.map((p) => `http://127.0.0.1:${p}`));
  for (const https of [443, 8443, 10000]) {
    const taken = config?.TCP?.[https];
    const proxy = config?.Web?.[`${host}:${https}`]?.Handlers?.["/"]?.Proxy;
    if (!taken) return { https, ready: false };
    if (ours.has(proxy)) return { https, ready: proxy === `http://127.0.0.1:${port}` && !config.AllowFunnel?.[`${host}:${https}`] };
  }
}

/** Shares JARVIS with the owner's own devices. Resolves with the address, waiting for the user where needed. */
async function share(port, alive) {
  const told = new Set();
  const once = (key, ...lines) => {
    if (told.has(key)) return false;
    told.add(key);
    say("", ...lines);
    return true;
  };
  for (; alive(); await sleep(4000)) {
    const cli = await findTailscale();
    if (!cli) {
      if (once("pasang", "Untuk membuka JARVIS di HP dan tablet, pasang Tailscale di komputer ini:", "https://tailscale.com/download", "Biarkan jendela ini terbuka. JARVIS melanjutkan sendiri setelah Tailscale terpasang.")) open("https://tailscale.com/download");
      continue;
    }
    const status = json((await run(cli, ["status", "--json", "--peers=false"])).text);
    if (status?.BackendState !== "Running") {
      once("masuk", "Tailscale belum terhubung. Buka aplikasi Tailscale di komputer ini, lalu masuk", "dan pastikan statusnya Connected. JARVIS menunggu.");
      continue;
    }
    const host = status.Self?.DNSName?.replace(/\.$/, "");
    if (!host) {
      if (once("dns", "MagicDNS di akun Tailscale Anda belum aktif. Aktifkan di:", "https://login.tailscale.com/admin/dns")) open("https://login.tailscale.com/admin/dns");
      continue;
    }
    const config = async () => json((await run(cli, ["serve", "status", "--json"])).text);
    let slot = pickPort(await config(), host, port);
    if (!slot) {
      once("penuh", "Port 443, 8443, dan 10000 di Tailscale sudah Anda pakai untuk hal lain.", "Kosongkan salah satunya supaya JARVIS bisa dibagikan.");
      continue;
    }
    if (!slot.ready) {
      const result = await run(cli, ["serve", "--bg", `--https=${slot.https}`, `http://127.0.0.1:${port}`], {
        seconds: 300,
        onText: (text) => {
          const url = /https:\/\/login\.tailscale\.com\/\S+/.exec(text)?.[0];
          if (url && once("izin", "Tailscale meminta izin satu kali untuk membuat alamat aman (HTTPS). Setujui di:", url)) open(url);
        },
      });
      slot = pickPort(await config(), host, port);
      if (!slot?.ready) {
        if (!told.has("izin")) once("gagal", "Tailscale menolak:", ...result.text.trim().split("\n"), "JARVIS mencoba lagi sendiri.");
        continue;
      }
    }
    const url = `https://${host}${slot.https === 443 ? "" : `:${slot.https}`}`;
    once("sertifikat", "Menyiapkan alamat aman. Yang pertama kali bisa sampai satu menit…");
    // Asking for the page also makes Tailscale fetch the certificate.
    if (await answers(url, 60_000)) return url;
    once("lambat", `Alamat ${url} belum menjawab. JARVIS mencoba lagi sendiri.`);
  }
}

/* ---------- alur ---------- */

say("", "JARVIS", "");
if (Number(process.versions.node.split(".")[0]) < 22) {
  open("https://nodejs.org/id/download");
  stop(`Node.js di komputer ini versi ${process.versions.node}. JARVIS perlu versi 22 atau lebih baru:`, "https://nodejs.org/id/download");
}
// A sync service copies files while the database writes them, which can damage it.
if (/[\\/](OneDrive|Dropbox|Google Drive|Mobile Documents)/i.test(root)) stop("Folder JARVIS berada di dalam folder yang disinkronkan (OneDrive, iCloud, atau sejenisnya),", "dan itu bisa merusak datanya. Pindahkan foldernya, misalnya ke:", windows ? "C:\\JARVIS" : "folder Home Anda", "lalu buka “Mulai JARVIS” dari sana.");
await prepare();
say("Menyalakan JARVIS…");
const { child, port } = await startServer();
await mkdir(dataDir, { recursive: true });
await rm(linkFile, { force: true });
let running = true;
child.on("exit", (code) => {
  running = false;
  say("", "JARVIS berhenti.");
  process.exit(code ?? 0);
});
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => child.kill());
// Keeps a Mac from falling asleep while JARVIS is on. Windows has this in its power settings.
if (mac) spawn("caffeinate", ["-i", "-w", String(child.pid)], { stdio: "ignore" }).on("error", () => {});

say("", `Di komputer ini:  http://localhost:${port}`);
open(`http://localhost:${port}`);

const url = await share(port, () => running);
if (url) {
  await writeFile(linkFile, JSON.stringify({ url }));
  const { renderUnicodeCompact } = await import("uqr");
  say("", `Di HP dan tablet: ${url}`, "", ...renderUnicodeCompact(url, { border: 2 }).split("\n"));
  say("", "1. Pasang aplikasi Tailscale di HP atau tablet, lalu masuk dengan akun yang sama.", "2. Pindai kode di atas dengan kamera, atau buka alamatnya.", "3. Pilih “Tambahkan ke Layar Utama” supaya JARVIS terbuka seperti aplikasi.");
  say("", "Kode ini juga ada di JARVIS: Pengaturan → HP dan tablet.");
}
say("", "Biarkan jendela ini terbuka selama JARVIS dipakai. Tutup jendela untuk mematikannya.", "");
