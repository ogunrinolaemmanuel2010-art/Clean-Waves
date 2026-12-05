import react from '@vitejs/plugin-react'
import process from 'node:process'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [react()],
  // Vercel and local dev serve from /; GitHub Pages uses the repository path.
  base: process.env.VERCEL ? '/' : command === 'build' ? '/Clean-Waves/' : '/',
}))
