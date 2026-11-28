import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build`        -> dist/ (multi-file, base ./)
// `npm run build:single` -> ../spss/index.html (satu file, bisa dibuka langsung tanpa server)
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' ? [react(), viteSingleFile()] : [react()],
  build: mode === 'single'
    ? { outDir: '../spss', emptyOutDir: true, chunkSizeWarningLimit: 4000 }
    : { outDir: 'dist', chunkSizeWarningLimit: 4000 },
  test: { globals: true, environment: 'node', include: ['tests/**/*.test.ts'] },
}));
