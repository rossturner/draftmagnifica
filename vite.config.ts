import { cloudflare } from '@cloudflare/vite-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

process.env.DRAFTMAGNIFICA_BUILD ??= String(Date.now())

export default defineConfig({
  plugins: [react(), cloudflare()],
  define: { __BUILD__: JSON.stringify(process.env.DRAFTMAGNIFICA_BUILD) },
  optimizeDeps: { entries: ['index.html'] },
})
