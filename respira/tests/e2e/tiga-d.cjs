/* Uji interaksi 3D dengan WebGL: node tests/e2e/tiga-d.cjs
   Mengetuk struktur pada kanvas, memutar, memperbesar, mengubah sudut pandang, dan memotong model.
   Perubahan dinilai dari piksel kanvas, bukan dari keadaan tombol. Alamat server: BASE. */
const { chromium } = require("playwright"), zlib = require("zlib");
const BASE = process.env.BASE || "http://localhost:3000";
let bad = 0; const cek = (n, ok, x = "") => { if (!ok) bad++; console.log(`${ok ? "ok    " : "GAGAL "} ${n}${x ? `, ${x}` : ""}`); };
/* Membaca PNG 8-bit RGB(A) tanpa pustaka tambahan */
function png(b) {
  let o = 8, w, h, ch, d = []; while (o < b.length) { const n = b.readUInt32BE(o), t = b.toString("ascii", o + 4, o + 8), c = b.subarray(o + 8, o + 8 + n); if (t === "IHDR") { w = c.readUInt32BE(0); h = c.readUInt32BE(4); ch = c[9] === 6 ? 4 : 3; } if (t === "IDAT") d.push(c); o += n + 12; }
  const r = zlib.inflateSync(Buffer.concat(d)), s = w * ch, p = Buffer.alloc(s * h);
  for (let y = 0; y < h; y++) { const f = r[y * (s + 1)]; for (let x = 0; x < s; x++) { const a = x >= ch ? p[y * s + x - ch] : 0, u = y ? p[(y - 1) * s + x] : 0, q = x >= ch && y ? p[(y - 1) * s + x - ch] : 0; let v = 0; if (f === 1) v = a; else if (f === 2) v = u; else if (f === 3) v = (a + u) >> 1; else if (f === 4) { const e = a + u - q, i = Math.abs(e - a), j = Math.abs(e - u), k = Math.abs(e - q); v = i <= j && i <= k ? a : j <= k ? u : q; } p[y * s + x] = r[y * (s + 1) + 1 + x] + v; } }
  return { p, ch, n: w * h };
}
const beda = (a, b) => { const A = png(a), B = png(b); let n = 0; for (let i = 0; i < A.n; i++) { const o = i * A.ch; if (Math.abs(A.p[o] - B.p[o]) + Math.abs(A.p[o + 1] - B.p[o + 1]) + Math.abs(A.p[o + 2] - B.p[o + 2]) > 36) n++; } return (n / A.n) * 100; };
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await (await b.newContext({ viewport: { width: 1000, height: 640 } })).newPage(), errs = [];
  p.on("pageerror", (e) => errs.push(e.message)); p.setDefaultTimeout(15000);
  await p.addInitScript(() => localStorage.setItem("respira-v1", JSON.stringify({ state: { quality: "low", motion: "reduce" }, version: 1 })));
  await p.goto(BASE + "/anatomi"); await p.waitForSelector("canvas"); await p.waitForTimeout(9000);
  const nafas = p.getByRole("button", { name: "Animasi napas" }); if ((await nafas.getAttribute("aria-pressed")) === "true") await nafas.click();
  const box = await p.locator("canvas").first().boundingBox(), clip = { x: box.x + box.width * 0.3, y: box.y + box.height * 0.15, width: box.width * 0.4, height: box.height * 0.6 };
  const foto = async (t = 1500) => { await p.waitForTimeout(t); return p.screenshot({ clip }); };
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  // Perender perangkat lunak hanya beberapa bingkai per detik, jadi tunggu URL berubah, bukan jeda tetap.
  await p.mouse.click(cx - 40, cy); await p.waitForURL(/[?&]s=/, { timeout: 12000 }).catch(() => {}); const kena = new URL(p.url()).searchParams.get("s") || "";
  cek("mengetuk struktur pada kanvas", !!kena, kena);
  cek("panel informasi tampil", await p.getByRole("button", { name: "Tutup panel" }).waitFor({ timeout: 6000 }).then(() => true, () => false));
  await p.getByRole("button", { name: "Tutup panel" }).click(); await p.getByRole("button", { name: "Kembalikan kamera" }).click();
  const a = await foto(3500), a2 = await foto(800); cek("kanvas tenang saat gerak dihentikan", beda(a, a2) < 1, `${beda(a, a2).toFixed(2)}%`);
  await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + 160, cy, { steps: 6 }); await p.mouse.up();
  const r = await foto(2000); cek("memutar dengan seret", beda(a2, r) > 5, `${beda(a2, r).toFixed(1)}% piksel berubah`);
  await p.mouse.move(cx, cy); for (let i = 0; i < 4; i++) await p.mouse.wheel(0, -240);
  const z = await foto(2000); cek("memperbesar dengan roda", beda(r, z) > 5, `${beda(r, z).toFixed(1)}%`);
  await p.getByRole("button", { name: "Kembalikan kamera" }).click();
  const k = await foto(3500); cek("kamera kembali ke awal", beda(a2, k) < beda(a2, z) / 2, `${beda(a2, k).toFixed(1)}%`);
  const pot = p.getByRole("button", { name: /Bidang/ }); if (await pot.count()) { await pot.first().click(); const q = await foto(2000); cek("bidang potong", beda(k, q) > 1, `${beda(k, q).toFixed(1)}%`); }
  cek("tanpa galat halaman", !errs.length, errs[0]);
  await b.close(); console.log(bad ? `${bad} gagal` : "Semua uji 3D lulus"); process.exit(bad ? 1 : 0);
})();
