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

it('keeps existing games as standard games when Milty is added', async () => {
  const sinceMilty = MIGRATIONS.slice(MIGRATIONS.findIndex((migration) => migration.name === '0014_milty.sql'))
  const drops = ['milty_fixed_system', 'milty_rule', 'milty_pick', 'milty_pool', 'milty_slice_system'].map((table) => `DROP TABLE ${table}`)
  const columns = [...['milty_style', 'setup', 'milty_slice_count', 'milty_pool_size', 'milty_bans', 'milty_source', 'milty_order'].map((c) => `ALTER TABLE game DROP COLUMN ${c}`), 'ALTER TABLE player DROP COLUMN pick_position']
  await env.DB.batch([...drops, ...columns].map((statement) => env.DB.prepare(statement)))

  await db.insertInto('organiser').values({ id: 'o2', display_name: 'Hannah', created_at: '2026-01-01' }).execute()
  await env.DB.prepare("INSERT INTO game (id, organiser_id, title, seat_mode, colour_mode, speaker_mode, stage, version, created_at) VALUES ('g3', 'o2', 'Game', 'manual', 'faction', 'table', 'setting_up', 1, '2026-01-01')").run()
  await env.DB.prepare("INSERT INTO player (id, game_id, name, seat, link_version, is_organiser, joined_after_bans) VALUES ('p3', 'g3', 'Marcus', 1, 1, 0, 0)").run()

  await applyD1Migrations(env.DB, sinceMilty, 'milty_migrations')

  const row = (await db.selectFrom('game').selectAll().where('id', '=', 'g3').executeTakeFirst())!
  expect(row).toMatchObject({ setup: 'standard', milty_style: null, milty_slice_count: null, milty_pool_size: null, milty_bans: null, milty_source: null, milty_order: null })
  expect(await db.selectFrom('player').select(['name', 'pick_position']).where('game_id', '=', 'g3').execute()).toEqual([{ name: 'Marcus', pick_position: null }])
})
