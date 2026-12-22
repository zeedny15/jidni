import { defineConfig } from 'vite';
const di = (f) => new URL(f, import.meta.url).pathname;
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 7000, rolldownOptions: { input: { index: di('index.html'), perbandingan: di('perbandingan.html') } } } });
