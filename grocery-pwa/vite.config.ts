import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { dgDev } from 'dgclient/vite'

// The marketplace serves this app at the ROOT of its own subdomain (https://grocer.example.com/), so absolute
// paths ("/assets/...", "/sw.js") and a root-scoped service worker are correct.
// `dgDev()` proxies /_dg/* to a dev sandbox while running `npm run dev` (it does nothing without .dg/dev.json).
export default defineConfig({
  base: '/',
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  plugins: [
    react(),
    tailwindcss(),
    dgDev(),
    VitePWA({
      registerType: 'prompt', // we show an "update available" banner instead of reloading under the user
      // The manifest is a static file in public/ so it can carry the dg.run `config` declaration.
      manifest: false,
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'], // precache the app shell -> opens offline
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/_dg\//], // never answer the app backend from the cache
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
