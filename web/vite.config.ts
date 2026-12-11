import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/**
 * The web app calls the API at /api on its OWN address, and Vite forwards
 * those calls to the API on port 3100. To the browser everything is one
 * origin, so the session cookie and CSRF protection just work: on this
 * computer, and from a phone on the same Wi-Fi (npm run dev:lan).
 * When deployed, a reverse proxy does the same job.
 */
const proxy = {
  '/api': {
    target: 'http://localhost:3100',
    rewrite: (path: string) => path.replace(/^\/api/, ''),
    // Keep the browser's Host header (changeOrigin off), so the API's CSRF check sees one origin.
    changeOrigin: false,
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
})
