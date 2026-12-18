import { defineConfig } from 'vite'

// dg.run serves your app at the ROOT of its own address, so `base` stays '/'.
// Don't output anything to a top-level `_dg`, `_next` or `_vercel` folder: those paths belong to the platform.
//
// GitHub Actions sets GITHUB_SHA and GITHUB_REF_NAME. They are baked into the page so you can see WHICH commit a deployed build came from.
export default defineConfig({
  base: '/',
  define: {
    __BUILD__: JSON.stringify({
      commit: (process.env.GITHUB_SHA ?? 'local').slice(0, 7),
      ref: process.env.GITHUB_REF_NAME ?? 'local',
      builtAt: new Date().toISOString(),
    }),
  },
})
