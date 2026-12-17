import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig(async () => ({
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
  test: { include: ['test/**/*.test.ts'], setupFiles: ['test/setup.ts'] },
}))
