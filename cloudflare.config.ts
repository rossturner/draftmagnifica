import { bindings, defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'draftmagnifica',
    compatibilityDate: '2026-12-10',
    entrypoint: 'worker/index.ts',
    observability: { enabled: true },
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*'],
    },
    env: {
      DB: bindings.d1({ name: 'draftmagnifica', id: 'd1f0a7c2-3b5e-4c8d-9e21-7a6b4c3d2e1f' }),
      LINK_SECRET: bindings.secret(),
      GOOGLE_CLIENT_ID: bindings.secret(),
      GOOGLE_CLIENT_SECRET: bindings.secret(),
      DISCORD_CLIENT_ID: bindings.secret(),
      DISCORD_CLIENT_SECRET: bindings.secret(),
    },
  },
})
