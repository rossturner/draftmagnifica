import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig(async () => ({
  test: {
    maxWorkers: '50%',
    projects: [
      {
        test: { name: 'rules', environment: 'node', isolate: false, include: ['test/draft/**/*.test.ts', 'test/map/**/*.test.ts'] },
      },
      {
        plugins: [
          cloudflareTest({
            config: true,
            miniflare: {
              bindings: {
                MIGRATIONS: await readD1Migrations('migrations'),
                LINK_SECRET: 'test-link-secret',
                GOOGLE_CLIENT_ID: 'google-id',
                GOOGLE_CLIENT_SECRET: 'google-secret',
                DISCORD_CLIENT_ID: 'discord-id',
                DISCORD_CLIENT_SECRET: 'discord-secret',
              },
            },
          }),
        ],
        test: { name: 'worker', include: ['test/api/**/*.test.ts', 'test/db/**/*.test.ts'], setupFiles: ['test/setup.ts'], isolate: false },
      },
      {
        plugins: [react()],
        test: {
          name: 'pages',
          environment: 'jsdom',
          include: ['src/**/*.test.{ts,tsx}'],
          setupFiles: ['src/test/setup.ts'],
          pool: 'threads',
          isolate: false,
          testTimeout: 20000,
        },
      },
    ],
  },
}))
