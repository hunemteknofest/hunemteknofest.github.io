import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './' so the built site works under a GitHub Pages sub-path
export default defineConfig({
  plugins: [react()],
  base: './',
})
