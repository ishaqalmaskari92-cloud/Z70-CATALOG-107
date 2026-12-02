import { defineConfig } from 'vite';
export default defineConfig({
  root: 'client',
  envDir: '..',
  build: { outDir: 'dist', emptyOutDir: true, target: 'esnext' },
  server: { port: 5173, allowedHosts: true, proxy: { '/api': 'http://localhost:3001' } }
});
