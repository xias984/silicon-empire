import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the PWA works from any sub-path (e.g. static hosting).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    target: 'es2020',
    sourcemap: false,
  },
});
