import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src/renderer',
  base: './',
  build: {
    outDir: '../../dist/bundled',
    emptyOutDir: true,
    rollupOptions: {
      input: 'src/renderer/index.html',
    },
  },
  server: {
    port: 5173,
  },
  resolve: {
    alias: {
      '@': '/src/renderer',
    },
  },
});
