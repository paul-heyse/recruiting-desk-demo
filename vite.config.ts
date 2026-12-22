import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        desk: resolve(import.meta.dirname, 'index.html'),
        recruiter: resolve(import.meta.dirname, 'recruiter.html'),
      },
    },
  },
})
