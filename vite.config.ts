import { defineConfig } from 'vite';

export default defineConfig({
  root: 'web',
  // Relative paths so the site works at https://<user>.github.io/<repo>/ without configuration.
  base: './',
  publicDir: 'public',
  build: { outDir: '../dist', emptyOutDir: true },
  server: { host: true, port: 5173 },
  test: { root: '.', include: ['core/**/*.test.ts', 'web/src/**/*.test.ts'] },
} as any);
