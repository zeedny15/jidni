import { defineConfig } from 'vite';
const di = (f) => new URL(f, import.meta.url).pathname;
// PUBLIK=1 menghasilkan versi untuk situs publik: tanpa folder public/ (model dan foto teman) dan tanpa halaman perbandingan
const publik = !!process.env.PUBLIK, input = { index: di('index.html') };
if (!publik) input.perbandingan = di('perbandingan.html');
export default defineConfig({ base: './', publicDir: publik ? false : 'public', build: { target: 'es2022', outDir: publik ? 'dist-publik' : 'dist', chunkSizeWarningLimit: 7000, rolldownOptions: { input } } });
