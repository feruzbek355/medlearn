import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { resolve } from 'node:path'

// Dev rejimda /api va /admin-api so'rovlari backend (3000-port)ga yo'naltiriladi.
// Ikki sahifa: ilova (index.html) va admin panel (admin.html -> /admin).
export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: true, // Cloudflare Tunnel / ngrok domenlari uchun
    proxy: { '/api': 'http://localhost:3000', '/admin-api': 'http://localhost:3000' },
  },
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: { main: resolve(import.meta.dirname, 'index.html'), admin: resolve(import.meta.dirname, 'admin.html') },
      output: { manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined) },
    },
  },
})
