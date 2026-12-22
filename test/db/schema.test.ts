import { beforeEach, expect, it } from 'vitest'
import { runBatch } from '../../worker/db/client.ts'
import { loadCatalogue } from '../../worker/db/catalogue.ts'
import { insertGame, loadGame } from '../../worker/db/games.ts'
import { createGame } from '../../worker/draft/game.ts'
import { chance } from '../../worker/game-access.ts'
import type { Insertable } from 'kysely'
import type { DB } from '../../worker/db/types.ts'
import { db, env } from '../support.ts'

const game = (id: string, organiserId: string): Insertable<DB['game']> => ({
  id,
  organiser_id: organiserId,
  title: 'Game',
  seat_mode: 'manual',
  colour_mode: 'faction',
  speaker_mode: 'organiser',
  stage: 'setting_up',
  version: 1,
  created_at: '2026-01-01',
})
const player = (id: string, gameId: string) => ({
  id,
  game_id: gameId,
  name: 'Ann',
  seat: 1,
  link_version: 1,
  is_organiser: 0,
  joined_after_bans: 0,
})

let [g1, g2, p1] = ['', '', '']

beforeEach(async () => {
  const organiserId = crypto.randomUUID()
  ;[g1, g2, p1] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()]
  await db.insertInto('organiser').values({ id: organiserId, display_name: 'Org', created_at: '2026-01-01' }).execute()
  await db.insertInto('game').values([game(g1, organiserId), game(g2, organiserId)]).execute()
})

it('clears the speaker when the speaker player is deleted', async () => {
  await db.insertInto('player').values(player(p1, g1)).execute()
  await db.updateTable('game').set({ speaker_player_id: p1 }).where('id', '=', g1).execute()

  await db.deleteFrom('player').where('id', '=', p1).execute()

  const row = await db.selectFrom('game').select('speaker_player_id').where('id', '=', g1).executeTakeFirstOrThrow()
  expect(row.speaker_player_id).toBeNull()
})

it('accepts a speaker set before their player is inserted in the same batch', async () => {
  await runBatch(env.DB, [
    db.updateTable('game').set({ speaker_player_id: p1 }).where('id', '=', g1),
    db.insertInto('player').values(player(p1, g1)),
  ])
  const row = await db.selectFrom('game').select('speaker_player_id').where('id', '=', g1).executeTakeFirstOrThrow()
  expect(row.speaker_player_id).toBe(p1)
})

it('refuses a ban or assignment filed under a different game from its player', async () => {
  await db.insertInto('player').values(player(p1, g1)).execute()
  const ban = db
    .insertInto('ban')
    .values({ id: crypto.randomUUID(), game_id: g2, player_id: p1, faction_id: 'arborec', by_organiser: 0 })
    .execute()
  await expect(ban).rejects.toThrow(/FOREIGN KEY/)
  const assignment = db.insertInto('assignment').values({ player_id: p1, game_id: g2, by_organiser: 0 }).execute()
  await expect(assignment).rejects.toThrow(/FOREIGN KEY/)
})

it("keeps a removed player's ban, which has no player", async () => {
  await db
    .insertInto('ban')
    .values({ id: crypto.randomUUID(), game_id: g1, player_id: null, faction_id: 'arborec', by_organiser: 0 })
    .execute()
  expect(await db.selectFrom('ban').select('id').where('game_id', '=', g1).execute()).toHaveLength(1)
})

it('saves nothing from a batch when a later statement fails', async () => {
  const batch = runBatch(env.DB, [
    db.insertInto('player').values(player(p1, g1)),
    db.insertInto('player').values(player(p1, g1)),
  ])
  await expect(batch).rejects.toThrow(/UNIQUE/)
  expect(await db.selectFrom('player').select('id').where('game_id', '=', g1).execute()).toEqual([])
})

it('does nothing for an empty batch', async () => {
  await expect(runBatch(env.DB, [])).resolves.toEqual([])
})

it('stores a draft whose factions are assigned by the organiser', async () => {
  const organiserId = crypto.randomUUID()
  await db.insertInto('organiser').values({ id: organiserId, display_name: 'Org', created_at: '2026-01-01' }).execute()
  const game = createGame(
    { title: 'Assigned', plannedDate: null, note: '', expansionIds: [], method: 'assigned', setSize: null, setsVisible: null, seatMode: 'manual', colourMode: 'faction', speakerMode: 'table', systemMode: 'table', mapVisibility: 'start', handMode: 'kept', setup: 'standard', milty: null, mode: 'standard', twilight: null, playerNames: ['Hannah', 'Marcus', 'Priya'] },
    organiserId,
    '2026-12-19T00:00:00.000Z',
    await loadCatalogue(db),
    chance,
  )
  await insertGame(db, env.DB, game)
  expect((await loadGame(db, env.DB, game.id))!.method).toBe('assigned')
})
