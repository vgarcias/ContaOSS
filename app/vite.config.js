import { defineConfig } from 'vite';

// Relative addresses, so the build works from any folder of a static server.
export default defineConfig({
  base: './',
  build: { outDir: 'dist', target: 'es2022', cssCodeSplit: false },
});
