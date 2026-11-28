import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';

// The dev proxy follows PORT in backend/.env, so changing the API port there is enough.
function backendPort() {
  try {
    const m = /^\s*PORT\s*=\s*(\d+)/m.exec(fs.readFileSync(new URL('../backend/.env', import.meta.url), 'utf8'));
    return m ? m[1] : '5050';
  } catch {
    return '5050';
  }
}
const API = process.env.VITE_DEV_API || `http://localhost:${backendPort()}`;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: Number(process.env.VITE_PORT) || 5173,
    proxy: {
      '/api': { target: API, changeOrigin: false },
      '/sitemap.xml': API,
      '/robots.txt': API,
    },
  },
  build: {
    chunkSizeWarningLimit: 900,
  },
});
