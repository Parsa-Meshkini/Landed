import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Installable app + offline shell. Skipped under Vitest so tests never touch a service worker.
    ...(process.env.VITEST
      ? []
      : [
          VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icon.svg'],
            manifest: {
              id: '/',
              name: 'Landed',
              short_name: 'Landed',
              description: 'Money and credit for newcomers to Canada. Land, then build credit.',
              lang: 'en',
              start_url: '/dashboard',
              scope: '/',
              display: 'standalone',
              orientation: 'portrait',
              theme_color: '#0E1B2C',
              background_color: '#F6F3EC',
              categories: ['finance', 'education'],
              icons: [
                { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
                { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
                { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
                { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
              ],
            },
            workbox: {
              // App shell only. Never cache the API or auth: money data must be live and private.
              globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
              navigateFallback: '/index.html',
              navigateFallbackDenylist: [/^\/api\//, /^\/docs/, /^\/u\//, /^\/(robots\.txt|sitemap\.xml)$/],
              cleanupOutdatedCaches: true,
            },
          }),
        ]),
  ],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  // Same-origin API in dev so the HttpOnly refresh cookie works without CORS.
  server: {
    proxy: { '/api': { target: 'http://localhost:8000', changeOrigin: false } },
  },
  build: {
    rolldownOptions: {
      output: {
        // Keep third-party code and the six language bundles out of the app entry chunk.
        codeSplitting: {
          groups: [
            { name: 'locales', test: /src\/locales\//, priority: 20 },
            { name: 'vendor', test: /node_modules/, priority: 10 },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/__tests__/setup.ts'],
    css: false,
  },
})
