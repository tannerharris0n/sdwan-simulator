import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// ── Vite config ──
// The frontend opens a WebSocket to the same origin it's served from. In dev,
// Vite runs on 5173; we proxy /ws to the backend on 8080 so the code works
// unchanged in production too (single origin, single port).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: true,
    proxy: {
      '/ws': { target: 'ws://localhost:8080', ws: true, changeOrigin: true },
    },
  },
  build: { outDir: 'dist', sourcemap: false },
});
