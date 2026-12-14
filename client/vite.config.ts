import react from '@vitejs/plugin-react'
import path from 'node:path'
import { defineConfig } from 'vite'

const assetBase = (process.env.VITE_BASE ?? '/').trim() || '/'

export default defineConfig({
  base: assetBase.endsWith('/') ? assetBase : `${assetBase}/`,
  root: path.resolve(__dirname),
  plugins: [react()],
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, '../shared'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    fs: { allow: [path.resolve(__dirname, '..')] },
    proxy: {
      '/socket.io': { target: 'http://127.0.0.1:3001', ws: true },
      '/health': 'http://127.0.0.1:3001',
    },
  },
})
