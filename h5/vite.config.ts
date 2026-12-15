import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
export default defineConfig({
  base: '/h5/', plugins: [vue()],
  server: { proxy: { '/api': { target: process.env.H5_API_TARGET || 'http://127.0.0.1:8080', changeOrigin: true, rewrite: p => process.env.H5_API_KEEP_PREFIX === '1' ? p : p.replace(/^\/api/, '') } } },
})
