import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [react()],
  // Local Vite runs at /; the production site is hosted at /Clean-Waves/.
  base: command === 'build' ? '/Clean-Waves/' : '/',
}))
