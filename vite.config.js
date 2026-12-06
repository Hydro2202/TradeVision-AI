import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  // Use the same PORT as the API server (from .env), so the proxy always points at it.
  const apiPort = loadEnv(mode, process.cwd(), '').PORT || '3001';
  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: true, // reachable from your phone on the same Wi-Fi
      port: 5173,
      proxy: { '/api': `http://localhost:${apiPort}` },
    },
  };
});
