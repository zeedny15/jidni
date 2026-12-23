// Memotret adegan menjadi gambar diam (public/gambar/*.webp) dan mencatat jenisnya (src/content/gambar.json).
// Dipakai di kartu daftar penyakit dan saat peramban tidak punya WebGL.
// Pakai: jalankan `npm run dev`, lalu `node scripts/buat_gambar.mjs [alamat] [nama,nama]`. Butuh Playwright + Chromium.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
// urutan ruas yang mewakili keadaan normal, sakit, dan setelah terapi
const RUAS = {
  influenza: [0, 5, 12], faringitis: [0, 5, 11], tonsilitis: [0, 5, 11], laringitis: [0, 5, 10], difteri: [0, 6, 12],
  bronkitis: [1, 4, 9], pertusis: [0, 3, 12], bronkiolitis: [0, 4, 10], pneumonia: [0, 5, 11], 'tb-paru': [0, 8, 13],
  asma: [1, 7, 11], 'status-asmatikus': [0, 4, 13], ppok: [0, 3, 12], 'aspirasi-benda-asing': [1, 4, 9], 'pneumonia-aspirasi': [1, 6, 9],
  ards: [0, 7, 10], 'edema-paru': [0, 7, 15], 'efusi-pleura': [0, 6, 10], sars: [1, 6, 8], 'flu-burung': [1, 4, 11],
};
const FIS = [5, 3, 3, 2, 1, 1, 1, 1, 1], [, , asal = 'http://localhost:5173', hanya] = process.argv, catat = 'src/content/gambar.json';
const kerja = [...Object.entries(RUAS).map(([id, r]) => ({ id, rute: `penyakit/${id}`, bidik: r.map((n, f) => [n, `${id}-${f}`]) })), ...FIS.map((n, i) => ({ id: `fisiologi-${i + 1}`, rute: `fisiologi/${i + 1}`, bidik: [[n, `fisiologi-${i + 1}`]] }))].filter((x) => !hanya || hanya.split(',').includes(x.id));
mkdirSync('public/gambar', { recursive: true }); const jenis = existsSync(catat) ? JSON.parse(readFileSync(catat, 'utf8')) : {}, galat = [];
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const simpan = async (p, nama) => {
  const png = (await p.screenshot({ timeout: 90000 })).toString('base64');
  const webp = await p.evaluate(async (d) => { const i = new Image(); i.src = `data:image/png;base64,${d}`; await i.decode(); const c = document.createElement('canvas'); c.width = 1200; c.height = 750; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, 1200, 750); return c.toDataURL('image/webp', 0.84).split(',')[1]; }, png);
  writeFileSync(`public/gambar/${nama}.webp`, Buffer.from(webp, 'base64'));
};
const satu = async ({ rute, bidik }) => {
  const p = await b.newPage({ viewport: { width: 1080, height: 675 }, deviceScaleFactor: 1.25 }); p.on('pageerror', (e) => galat.push(`${rute}: ${e.message}`));
  await p.goto(`${asal}/?mutu=1#/${rute}`); await p.waitForFunction(() => window.__toko, null, { timeout: 60000 }); await p.evaluate(() => window.__toko.setState({ main: false }));
  await p.addStyleTag({ content: '.kepala,.panel,.fis-lanjut,.dok,.kaki,.pmt-kembali,.pmt-jenis,.lapis-label,.lapis,.grafik,.coba-hp{display:none!important}body{padding:0!important}.hal-adegan,.pemutar{display:block!important;height:100vh!important;min-height:0!important}.pmt-panggung{position:fixed!important;inset:0!important;height:100vh!important;z-index:99}' });
  for (const [n, nama] of bidik) {
    await p.evaluate((n) => { const t = window.__toko, r = t.getState().garis.ruas[n]; t.setState({ t: r.t0 + (r.t1 - r.t0) * 0.92, ruas: n, main: false, siap: false, label: false }); }, n);
    await p.waitForFunction(() => window.__toko.getState().siap, null, { timeout: 60000 }).catch(() => galat.push(`${nama}: lama`)); await p.waitForTimeout(nama.endsWith('-0') || nama.startsWith('fisiologi') ? 5000 : 1500);
    jenis[nama] = await p.evaluate(() => window.__toko.getState().jenis); await simpan(p, nama);
  }
  await p.close();
};
const beranda = async () => {
  const p = await b.newPage({ viewport: { width: 1080, height: 675 }, deviceScaleFactor: 1.25 }); p.on('pageerror', (e) => galat.push(`beranda: ${e.message}`)); await p.goto(`${asal}/?mutu=1#/`);
  await p.addStyleTag({ content: '.kepala,.pembuka,.lokasi,.lapis-label{display:none!important}.beranda-atas>.panggung{position:fixed!important;inset:0!important;height:100vh!important;z-index:99}' });
  await p.waitForSelector('.panggung canvas', { timeout: 60000 }); await p.waitForFunction(() => !document.querySelector('.memuat'), null, { timeout: 60000 }); await p.waitForTimeout(6000); await simpan(p, 'beranda'); await p.close();
};
const antre = [...kerja]; if (!hanya || hanya.split(',').includes('beranda')) await beranda(); await Promise.all([0, 1, 2].map(async () => { while (antre.length) await satu(antre.shift()); })); await b.close();
writeFileSync(catat, JSON.stringify(Object.fromEntries(Object.entries(jenis).sort()), null, 1) + '\n'); console.log(Object.keys(jenis).length, 'gambar', galat.length ? galat.join('\n') : 'tanpa galat');
