import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base relatif: situs bisa dipasang di subfolder mana pun (mis. GitHub Pages /jidni/rs/)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, assetsInlineLimit: 2048 },
});
