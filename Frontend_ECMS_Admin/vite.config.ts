import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';

const BACKEND_TARGET = 'http://127.0.0.1:8080';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],

  define: {
    global: 'globalThis',
  },

  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },

  server: {
    port: 5173,

    proxy: {
      '/api': {
        target: BACKEND_TARGET,
        changeOrigin: true,
        secure: false,
        cookieDomainRewrite: '',
        cookiePathRewrite: '/',
      },

      '/uploads': {
        target: BACKEND_TARGET,
        changeOrigin: true,
        secure: false,
        cookieDomainRewrite: '',
      },

      '/ws': {
        target: BACKEND_TARGET,
        ws: true,
        changeOrigin: true,
        secure: false,
        cookieDomainRewrite: '',
      },
    },
  },
});