import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],

  // Dev server config
  server: {
    port: 5173,
    // Proxy all /api requests to the Express server during development.
    // This means the React app can call fetch('/api/loans/...') without
    // hardcoding a host, and CORS is never an issue in dev.
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },

  // Production build output — Express will serve this from client/dist
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
