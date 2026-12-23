// Memeriksa semua naskah animasi, kuis, dan perbandingan: set, label, parameter, kamera, serta penunjuk ke teks PDF harus ada.
// Pakai: jalankan `npm run dev`, lalu `npm run cek:naskah` (alamat lain: node scripts/cek_naskah.mjs http://localhost:5174). Butuh Playwright + Chromium.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), asal = process.argv[2] ?? 'http://localhost:5173';
const id = JSON.parse(readFileSync(new URL('../src/content/indeks.json', import.meta.url), 'utf8')).penyakit.map((p) => p.id), n = Math.ceil(id.length / 3);
const bagian = [['fisiologi', 'bandingkan'], ['kuis', ...id.slice(0, n)], id.slice(n, 2 * n), id.slice(2 * n)];
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), galat = []; let bidikan = 0, soal = 0;
await Promise.all(bagian.map(async (x) => {
  const p = await b.newPage(); p.on('pageerror', (e) => galat.push(`halaman: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error') galat.push(`konsol: ${m.text()}`); });
  await p.goto(`${asal}/?mutu=0#/uji`); await p.waitForFunction(() => window.__cek, null, { timeout: 60000 }); const h = await p.evaluate((x) => window.__cek(x), x); bidikan += h.bidikan; soal += h.soal; galat.push(...h.galat); await p.close();
}));
await b.close(); console.log(`${id.length} penyakit, 9 fisiologi, ${bidikan} bidikan, ${soal} soal: ${galat.length ? `${galat.length} GALAT` : 'LULUS, 0 galat'}`); if (galat.length) { console.log(galat.join('\n')); process.exit(1); }
