import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    // Keeps the frontend calling a same-origin `/api` in development, exactly
    // as it does in production behind a single host.
    proxy: {
      '/api': { target: process.env.VITE_API_TARGET ?? 'http://localhost:4000', changeOrigin: true },
    },
  },
  preview: {
    proxy: {
      '/api': { target: process.env.VITE_API_TARGET ?? 'http://localhost:4000', changeOrigin: true },
    },
  },
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          maplibre: ['maplibre-gl'],
          three: ['three'],
          scroll: ['gsap', 'lenis'],
          motion: ['framer-motion'],
        },
      },
    },
  },
})
