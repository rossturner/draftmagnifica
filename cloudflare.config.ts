import { bindings, defineConfig, exports } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'draftmagnifica',
    compatibilityDate: '2026-12-10',
    entrypoint: 'worker/index.ts',
    observability: { enabled: true },
    domains: ['draftmagnifica.com'],
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*'],
    },
    env: {
      DB: bindings.d1({ name: 'draftmagnifica', id: '968e968e-9711-46ea-bcaa-d1b94856d101' }),
      LINK_SECRET: bindings.secret(),
      GOOGLE_CLIENT_ID: bindings.secret(),
      GOOGLE_CLIENT_SECRET: bindings.secret(),
      DISCORD_CLIENT_ID: bindings.secret(),
      DISCORD_CLIENT_SECRET: bindings.secret(),
    },
    exports: {
      GameRoom: exports.durableObject({ storage: 'sqlite' }),
    },
  },
})
