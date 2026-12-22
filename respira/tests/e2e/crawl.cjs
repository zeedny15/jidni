/* Uji peramban: node tests/e2e/crawl.cjs <halaman|kontrol> [jalur...]
   halaman: status, galat konsol, gambar rusak, luapan mendatar, dan judul pada tiga lebar layar.
   kontrol: menekan setiap tombol pada isi halaman dan melaporkan galat serta tombol tanpa akibat.
   Alamat server: BASE (bawaan http://localhost:3000). Butuh paket playwright dan Chromium. */
const { chromium } = require("playwright");
const BASE = process.env.BASE || "http://localhost:3000", [mode = "halaman", ...paths] = process.argv.slice(2);
const ALL = ["/", "/anatomi", "/fisiologi", "/suara-paru", "/radiologi", "/pertukaran-gas", "/ventilator", "/histopatologi", "/farmakologi", "/pustaka", "/pustaka/asma", "/progres", "/pengaturan", "/sumber"];
/* TANPA_GL=1 mematikan WebGL: kontrol diuji cepat, sekaligus memeriksa tampilan pengganti kanvas 3D. */
const ARGS = process.env.TANPA_GL ? ["--disable-gpu", "--disable-software-rasterizer", "--disable-3d-apis", "--autoplay-policy=no-user-gesture-required"] : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"];
const IGNORE = /THREE\.Clock|ReadPixels|GPU stall|No available adapters/;
let fails = 0;
const fail = (m) => { fails++; console.log("GAGAL", m); };
async function open(b, vp, theme = "dark") {
  const c = await b.newContext({ viewport: vp, isMobile: vp.width < 600, hasTouch: vp.width < 600, acceptDownloads: true }), p = await c.newPage(), errs = [];
  await p.addInitScript((t) => { if (!localStorage.getItem("respira-v1")) localStorage.setItem("respira-v1", JSON.stringify({ state: { quality: "low", theme: t }, version: 1 })); }, theme);
  p.on("pageerror", (e) => errs.push("pageerror " + e.message.slice(0, 200)));
  p.on("console", (m) => { if (m.type() === "error" && !IGNORE.test(m.text())) errs.push("console " + m.text().slice(0, 200)); });
  p.on("response", (r) => { if (r.status() >= 400 && r.url().startsWith(BASE)) errs.push(`${r.status()} ${r.url()}`); });
  return { c, p, errs };
}
async function pages(b, list) {
  for (const [vp, theme] of [[{ width: 360, height: 740 }, "light"], [{ width: 820, height: 1180 }, "dark"], [{ width: 1440, height: 900 }, "light"]]) {
    const { c, p, errs } = await open(b, vp, theme);
    for (const u of list) {
      errs.length = 0;
      const r = await p.goto(BASE + u, { waitUntil: "load", timeout: 45000 }); await p.waitForTimeout(2200);
      const x = await p.evaluate(() => { const d = document.documentElement, ids = [...document.querySelectorAll("[id]")].map((e) => e.id), w = d.clientWidth;
        return { over: d.scrollWidth - w, who: [...document.querySelectorAll("main *")].filter((e) => { const r = e.getBoundingClientRect(); return r.right > w + 2 && r.width > 0 && !e.closest(".overflow-x-auto,.overflow-hidden,.thin-scroll,canvas") && getComputedStyle(e).position !== "fixed"; }).slice(0, 2).map((e) => e.className?.toString().slice(0, 80)), img: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src), dup: ids.filter((v, i) => ids.indexOf(v) !== i).slice(0, 3), h1: document.querySelectorAll("h1").length, title: document.title, noname: [...document.querySelectorAll("button,a,input,[role=slider]")].filter((e) => e.offsetParent && !(e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") || e.textContent.trim() || e.closest("label") || e.labels?.length)).map((e) => e.outerHTML.slice(0, 100)).slice(0, 2) }; });
      const t = `${u} @${vp.width}`;
      if (!r.ok()) fail(`${t} status ${r.status()}`); if (x.over > 1) fail(`${t} meluap ${x.over}px ${x.who}`); if (x.img.length) fail(`${t} gambar rusak ${x.img}`); if (x.dup.length) fail(`${t} id ganda ${x.dup}`); if (x.h1 !== 1) fail(`${t} h1 = ${x.h1}`); if (!/Respi Jidni/.test(x.title)) fail(`${t} judul ${x.title}`); if (x.noname.length) fail(`${t} tanpa nama ${x.noname}`);
      if (errs.length) fail(`${t} ${[...new Set(errs)].slice(0, 3).join(" | ")}`);
    }
    await c.close();
  }
}
async function controls(b, list) {
  for (const u of list) {
    const { c, p, errs } = await open(b, { width: 1280, height: 820 }); let n = 0; const dead = [], seen = new Set();
    await p.goto(BASE + u, { waitUntil: "load", timeout: 45000 }); await p.waitForTimeout(6000);
    const path = new URL(BASE + u).pathname, t0 = Date.now();
    for (let i = 0; i < 140 && Date.now() - t0 < 42000; i++) {
      const next = await p.evaluate((seen) => {
        const S = new Set(seen), q = [...document.querySelectorAll('main button:not([disabled]), [role=dialog] button:not([disabled])')].filter((e) => e.getClientRects().length);
        for (const e of q) { const k = (e.getAttribute("role") || "") + "|" + (e.getAttribute("aria-label") || e.textContent.trim()).slice(0, 60); if (S.has(k) || /layar penuh|Hapus data|combobox|radio\|(Materi|Laboratorium)$|Pulihkan cadangan/i.test(k)) continue; window.__t = e; const on = ["on", "active", "checked"].includes(e.dataset.state) && e.getAttribute("role") !== "switch"; return { k, on }; } return null; }, [...seen]);
      if (!next) break; seen.add(next.k); if (next.on) continue; n++;
      const r = await p.evaluate(async () => {
        const e = window.__t, key = (m) => m.target, base = new Set(), aft = new Set(); let cur = base; const st = () => localStorage.getItem("respira-v1") + location.href;
        const ob = new MutationObserver((l) => l.forEach((m) => { cur.add(key(m)); m.addedNodes.forEach((x) => cur.add(x)); })); ob.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
        await new Promise((r) => setTimeout(r, 90)); const s0 = st(); cur = aft; e.click(); for (let q = 0; q < 9; q++) { await new Promise((r) => setTimeout(r, 110)); if ([...aft].some((x) => !base.has(x)) || st() !== s0) break; } ob.disconnect();
        return { hit: [...aft].filter((x) => !base.has(x)).length > 0 || st() !== s0 }; }).catch(() => ({ hit: true }));
      if (!r.hit) dead.push(next.k);
      if (new URL(p.url()).pathname !== path) { await p.goto(BASE + u, { waitUntil: "load" }); await p.waitForTimeout(2500); }
    }
    console.log(`${u}: ${n} tombol ditekan${dead.length ? `, tanpa akibat terlihat: ${dead.join("; ")}` : ""}`);
    if (!(await p.locator("main h1").count())) fail(`${u} isi hilang`); if (errs.length) fail(`${u} ${[...new Set(errs)].slice(0, 4).join(" | ")}`);
    await c.close();
  }
}
(async () => { const b = await chromium.launch({ args: ARGS }), l = paths.length ? paths : ALL; await (mode === "kontrol" ? controls : pages)(b, l); await b.close(); console.log(fails ? `${fails} kegagalan` : "LULUS"); process.exit(fails ? 1 : 0); })();
