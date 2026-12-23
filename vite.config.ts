import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
const stock = { '/stock': { target: 'https://api.openverse.org/v1', changeOrigin: true, rewrite: (p: string) => p.replace(/^\/stock/, '') } }
export default defineConfig({ plugins: [react()], server: { proxy: stock }, preview: { proxy: stock }, build: { chunkSizeWarningLimit: 1200 } })
