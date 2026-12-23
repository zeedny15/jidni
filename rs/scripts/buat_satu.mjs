// Satukan seluruh situs (kode, huruf, model, tekstur, gambar) ke satu berkas HTML yang bisa dibuka tanpa server dan tanpa internet.
// Pakai: npm run build:satu  ->  dist-satu/JIDNI-RS.html
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const akar = fileURLToPath(new URL('..', import.meta.url)), pub = `${akar}public/`;
const h = await build({ root: akar, configFile: false, base: './', logLevel: 'warn', plugins: [react()], publicDir: false,
  build: { write: false, target: 'es2022', assetsInlineLimit: () => true, cssCodeSplit: false, modulePreload: false, chunkSizeWarningLimit: 1e6, rolldownOptions: { output: { codeSplitting: false } } } });
const isi = (Array.isArray(h) ? h[0] : h).output, js = isi.filter((x) => x.type === 'chunk'), css = isi.filter((x) => x.fileName.endsWith('.css')).map((x) => x.source).join('\n');
if (js.length !== 1) throw new Error(`Seharusnya 1 berkas kode, ada ${js.length}`);
const aset = {}; for (const p of readdirSync(pub, { recursive: true })) if (statSync(pub + p).isFile() && !p.endsWith('.svg')) aset[p.replaceAll('\\', '/')] = readFileSync(pub + p).toString('base64');
const aman = (s) => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--'), ikon = `data:image/svg+xml;base64,${readFileSync(pub + 'ikon.svg').toString('base64')}`;
const html = readFileSync(`${akar}index.html`, 'utf8').replace('./ikon.svg', () => ikon).replace(/\s*<script type="module"[^>]*><\/script>/, '')
  .replace('</head>', () => `  <style>${css}</style>\n  </head>`).replace('</body>', () => `  <script>window.__ASET__=${JSON.stringify(aset)}</script>\n    <script type="module">${aman(js[0].code)}</script>\n  </body>`);
mkdirSync(`${akar}dist-satu`, { recursive: true }); writeFileSync(`${akar}dist-satu/JIDNI-RS.html`, html); console.log(`dist-satu/JIDNI-RS.html ${(html.length / 1048576).toFixed(1)} MB, ${Object.keys(aset).length} aset`);
