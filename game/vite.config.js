import { defineConfig } from 'vite';
const di = (f) => new URL(f, import.meta.url).pathname;
// PUBLIK=1: tanpa folder public/ (model dan foto teman) dan tanpa halaman perbandingan.
// WAJAH=1: model wajah ikut, tetapi foto asli dan halaman perbandingan tidak.
const publik = !!process.env.PUBLIK, wajah = !!process.env.WAJAH, tanpaFoto = publik || wajah, input = { index: di('index.html') };
if (!tanpaFoto) input.perbandingan = di('perbandingan.html');
const outDir = publik ? 'dist-publik' : wajah ? 'dist-wajah' : 'dist';
export default defineConfig({ base: './', publicDir: publik ? false : 'public', define: { __TANPA_FOTO__: JSON.stringify(tanpaFoto) }, build: { target: 'es2022', outDir, chunkSizeWarningLimit: 7000, rolldownOptions: { input } } });
