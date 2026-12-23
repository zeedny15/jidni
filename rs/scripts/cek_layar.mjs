// Membandingkan teks yang benar-benar tampil di layar (6 bagian x 20 penyakit) dengan materi di src/content/, yang sudah dicocokkan ke PDF oleh cek:isi.
// Pakai: npm run build && npm run preview, lalu npm run cek:layar. Butuh Playwright + Chromium.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), asal = process.argv[2] ?? 'http://localhost:4173', baca = (p) => JSON.parse(readFileSync(new URL(`../src/content/${p}`, import.meta.url), 'utf8'));
// Tidak dihitung: keterangan foto PDF (fotonya tidak dipakai, digantikan adegan 3D) dan judul kolom tabel.
const rapi = (s) => s.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim(), daun = (x, k = '') => (typeof x === 'string' ? (['pdf', 'jenis', 'id'].includes(k) ? [] : [rapi(x)]) : Array.isArray(x) ? x.flatMap((y) => daun(y, k)) : x && typeof x === 'object' ? Object.entries(x).flatMap(([a, y]) => (['src', 'keterangan', 'kepala'].includes(a) ? [] : daun(y, a))) : []);
const id = baca('indeks.json').penyakit.map((p) => p.id), hilang = []; let teks = 0, angka = 0; const b = await chromium.launch();
await Promise.all([0, 1, 2, 3].map(async (w) => {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); await p.goto(`${asal}/?tanpa3d#/kredit`);
  for (const d of id.filter((_, i) => i % 4 === w)) { const tab = baca(`penyakit/${d}.json`).tab;
    for (const t of Object.keys(tab)) { await p.evaluate((h) => { location.hash = h; }, `#/penyakit/${d}/${t}`); const mau = daun(tab[t]).filter(Boolean);
      await p.waitForFunction((j) => document.querySelector('#isi-tab')?.textContent.replace(/\s+/g, ' ').includes(j), rapi(tab[t].judul ?? mau[0]), { timeout: 20000 }).catch(() => hilang.push(`${d}/${t}: tidak tampil`));
      const isi = await p.evaluate(() => { const o = [], f = (n) => { if (n.nodeType === 3) o.push(n.data); else { const blok = n.nodeType === 1 && !/^(B|STRONG|EM|I|SPAN|A|SUB|SUP|MARK)$/.test(n.tagName); if (blok) o.push(' '); n.childNodes.forEach(f); if (blok) o.push(' '); } }; f(document.querySelector('#isi-tab')); return o.join('').replace(/\s+/g, ' '); });
      for (const s of mau) { teks++; angka += (s.match(/\d+(?:[.,]\d+)*/g) ?? []).length; if (!isi.includes(s)) hilang.push(`${d}/${t}: ${s.slice(0, 110)}`); } } }
}));
await b.close(); console.log(`${id.length} penyakit x 6 bagian: ${teks} teks dan ${angka} angka di layar, ${hilang.length ? `${hilang.length} BERBEDA` : 'semuanya sama'}`); if (hilang.length) { console.log(hilang.slice(0, 60).join('\n')); process.exit(1); }
