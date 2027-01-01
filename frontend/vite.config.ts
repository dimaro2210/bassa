import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import compress from './vite-compress.ts'

// Django runs on port 8000 by default (set DJANGO_URL to change it). In
// development Vite forwards the API, uploads and the technical team's Django admin to it, so
// the browser talks to one origin and the login session cookie is shared.
const DJANGO = process.env.DJANGO_URL ?? 'http://127.0.0.1:8000'

// Keep the browser's Host header (changeOrigin: false) so Django's CSRF
// check sees the same origin the browser sent.
const toDjango = { target: DJANGO, changeOrigin: false }

/** The admin panel is a second page: every /admin address opens admin.html. */
function adminPage(): Plugin {
  return {
    name: 'admin-page',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (/^\/admin(\/|\?|$)/.test(req.url ?? '')) req.url = '/admin.html'
        next()
      })
    },
  }
}

export default defineConfig({
  plugins: [adminPage(), react(), tailwindcss(), compress()],
  build: { rolldownOptions: { input: { main: 'index.html', admin: 'admin.html' } } },
  server: {
    proxy: {
      '/api': toDjango,
      '/media': toDjango,
      '/django-admin': toDjango,
      '/static': toDjango,
    },
  },
})
