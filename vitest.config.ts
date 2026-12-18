import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig(async () => ({
  test: {
    projects: [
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
        test: { name: 'worker', include: ['test/**/*.test.ts'], setupFiles: ['test/setup.ts'] },
      },
      {
        plugins: [react()],
        test: {
          name: 'pages',
          environment: 'jsdom',
          include: ['src/**/*.test.{ts,tsx}'],
          setupFiles: ['src/test/setup.ts'],
          testTimeout: 20000,
        },
      },
    ],
  },
}))
