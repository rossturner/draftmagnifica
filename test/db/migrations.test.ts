import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { expect, it } from 'vitest'
import { db, env } from '../support.ts'

const { MIGRATIONS } = env as unknown as { MIGRATIONS: D1Migration[] }

it('keeps existing drafts, and their removal with the game, when the assigned method is added', async () => {
  const assigned = MIGRATIONS.find((migration) => migration.name === '0006_assigned_method.sql')!
  const original = MIGRATIONS.flatMap((migration) => migration.queries).find((query) => query.startsWith('CREATE TABLE draft ('))!
  await env.DB.batch([env.DB.prepare('DROP TABLE draft'), env.DB.prepare(original)])

  const game = { organiser_id: 'o1', title: 'Game', seat_mode: 'manual', colour_mode: 'faction', speaker_mode: 'table', stage: 'setting_up', version: 1, created_at: '2026-01-01' } as const
  const banRank = { game_id: 'g1', method: 'ban_rank', set_size: null, sets_visible: null } as const
  const dealtSets = { game_id: 'g2', method: 'dealt_sets', set_size: 4, sets_visible: 0 } as const
  await db.insertInto('organiser').values({ id: 'o1', display_name: 'Hannah', created_at: '2026-01-01' }).execute()
  await db.insertInto('game').values([{ ...game, id: 'g1' }, { ...game, id: 'g2' }]).execute()
  await db.insertInto('draft').values([banRank, dealtSets]).execute()
  await expect(db.updateTable('draft').set({ method: 'assigned' }).where('game_id', '=', 'g1').execute()).rejects.toThrow(/CHECK/)

  await applyD1Migrations(env.DB, [assigned], 'repeated_migrations')

  expect(await db.selectFrom('draft').selectAll().orderBy('game_id').execute()).toEqual([banRank, dealtSets])
  await db.deleteFrom('game').where('id', '=', 'g1').execute()
  expect(await db.selectFrom('draft').selectAll().execute()).toEqual([dealtSets])
})
