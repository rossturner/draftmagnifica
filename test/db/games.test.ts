import { beforeEach, describe, expect, it, vi } from 'vitest'
import { type Game, GameError } from '../../worker/draft/model.ts'
import {
  addPlayer,
  createGame,
  removePlayer,
  restartDraft,
  setSpeaker,
  startDraft,
  submitBan,
  submitPick,
  submitRanking,
  updateDetails,
  updateSettings,
} from '../../worker/draft/game.ts'
import { loadCatalogue } from '../../worker/db/catalogue.ts'
import { insertGame, loadGame, saveGame, StaleGame } from '../../worker/db/games.ts'
import { as, seeded, settings } from '../draft/support.ts'
import { db, env } from '../support.ts'

const catalogue = await loadCatalogue(db)
let chance = seeded()
let organiserId: string

beforeEach(async () => {
  organiserId = crypto.randomUUID()
  chance = { ...seeded(5), id: () => crypto.randomUUID() }
  await db.insertInto('organiser').values({ id: organiserId, display_name: 'Olive', created_at: '2026-01-01' }).execute()
})

async function create(count: number, changes: object = {}): Promise<Game> {
  const playerNames = Array.from({ length: count }, (_, i) => `Player ${i + 1}`)
  const input = { ...settings, ...changes, title: 'Test', plannedDate: null, note: '', playerNames, organiserSeat: 1 }
  const game = createGame(input, organiserId, '2026-01-01T00:00:00.000Z', catalogue, chance)
  await insertGame(db, env.DB, game)
  return stored(game)
}

async function stored(expected: Game): Promise<Game> {
  const loaded = (await loadGame(db, expected.id))!
  const tidy = (g: Game) => ({
    ...g,
    version: 0,
    expansionIds: [...g.expansionIds].sort(),
    players: [...g.players].sort((a, b) => a.seat - b.seat).map((p) => ({ ...p, dealt: [...p.dealt].sort() })),
  })
  expect(tidy(loaded)).toEqual(tidy(expected))
  return loaded
}

async function save(before: Game, after: Game): Promise<Game> {
  await saveGame(db, env.DB, before, after)
  return stored(after)
}

it('stores every step of a large ban and rank game', async () => {
  const all = catalogue.factions.map((f) => f.id)
  let game = await create(9, { expansionIds: ['pok', 'te', 'ds'], colourMode: 'players', speakerMode: 'draft' })
  game = await save(game, startDraft(game, catalogue, chance))
  for (const p of game.players) {
    game = await save(game, submitBan(game, as(p.id), p.id, p.seat === 1 ? 'arborec' : null, catalogue, chance))
  }
  game = await save(game, removePlayer(game, game.players[0]!.id, catalogue, chance))
  expect(game.removedPlayersBans).toHaveLength(1)
  for (const p of game.players) {
    const list = p.seat === 1 ? all.filter((f) => f !== 'arborec') : all.filter((f) => f !== 'arborec').slice(0, 4)
    game = await save(game, submitRanking(game, as(p.id), p.id, list, ['red', 'blue'], catalogue, chance))
  }
  expect(game.stage).toBe('leftover')
  game = await save(game, restartDraft(game))
  expect(game.stage).toBe('setting_up')
})

it('stores dealt sets, picks and late players', async () => {
  let game = await create(3)
  const dealt = { ...settings, method: 'dealt_sets', setSize: 3, setsVisible: false, expansionIds: ['te'] } as const
  game = await save(game, updateSettings(game, { ...dealt, expansionIds: ['te'] }, catalogue))
  game = await save(game, startDraft(game, catalogue, chance))
  for (const p of game.players) {
    game = await save(game, submitPick(game, as(p.id), p.id, p.dealt[0]!, [], catalogue, chance))
  }
  expect(game.stage).toBe('ready')
  game = await save(game, addPlayer(game, 'Late', catalogue, chance))
  expect(game.stage).toBe('picking')
})

it('refuses to save over a newer version, and changes nothing', async () => {
  const game = await create(3)
  const started = await save(game, startDraft(game, catalogue, chance))
  const stale = saveGame(db, env.DB, game, { ...game, title: 'Stale' })
  await expect(stale).rejects.toBeInstanceOf(StaleGame)
  expect((await loadGame(db, game.id))!).toEqual(started)
})

it('allows fifty games each', async () => {
  for (let i = 0; i < 50; i++) await create(3)
  await expect(create(3)).rejects.toThrow('50 games at once')
})

it('allows fifty games even when two are created at the same moment', async () => {
  for (let i = 0; i < 49; i++) await create(3)
  const make = () => {
    const names = ['A', 'B', 'C']
    const input = { ...settings, title: 'Race', plannedDate: null, note: '', playerNames: names, organiserSeat: 1 }
    return createGame(input, organiserId, '2026-01-01T00:00:00.000Z', catalogue, chance)
  }
  const results = await Promise.allSettled([insertGame(db, env.DB, make()), insertGame(db, env.DB, make())])
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
  const failed = results.find((r) => r.status === 'rejected') as PromiseRejectedResult
  expect(failed.reason).toBeInstanceOf(GameError)
  expect(failed.reason.message).toContain('50 games at once')
  const { n } = await db
    .selectFrom('game')
    .select((eb) => eb.fn.countAll<number>().as('n'))
    .where('organiser_id', '=', organiserId)
    .executeTakeFirstOrThrow()
  expect(n).toBe(50)
})

describe('removing players', () => {
  it('stores the new speaker when the random speaker leaves', async () => {
    let game = await create(4, { speakerMode: 'random' })
    game = await save(game, startDraft(game, catalogue, chance))
    const after = await save(game, removePlayer(game, game.speakerPlayerId!, catalogue, chance))
    expect(after.players.map((p) => p.id)).toContain(after.speakerPlayerId)
  })

  it("clears the speaker when the organiser's choice leaves", async () => {
    let game = await create(4, { speakerMode: 'organiser' })
    game = await save(game, setSpeaker(game, game.players[2]!.id))
    const after = await save(game, removePlayer(game, game.players[2]!.id, catalogue, chance))
    expect(after.speakerPlayerId).toBeNull()
  })

  it('keeps the bans of each removed player, and stores any change to them', async () => {
    let game = await create(6)
    game = await save(game, startDraft(game, catalogue, chance))
    for (const p of game.players) {
      const ban = ['arborec', 'winnu'][p.seat - 1] ?? null
      game = await save(game, submitBan(game, as(p.id), p.id, ban, catalogue, chance))
    }
    game = await save(game, removePlayer(game, game.players[0]!.id, catalogue, chance))
    game = await save(game, removePlayer(game, game.players[0]!.id, catalogue, chance))
    expect(game.removedPlayersBans.map((b) => b.factionId)).toEqual(['arborec', 'winnu'])
    const [, kept] = game.removedPlayersBans
    const changed = [kept!, { id: crypto.randomUUID(), factionId: 'nomad', byOrganiser: true }]
    game = await save(game, { ...game, removedPlayersBans: changed })
    expect(game.removedPlayersBans).toHaveLength(2)
  })
})

describe('saving', () => {
  it('rewrites the settings only when they change', async () => {
    const game = await create(3)
    const prepare = vi.spyOn(env.DB, 'prepare')
    try {
      await save(game, updateDetails(game, { title: 'Renamed', plannedDate: null, note: '' }))
      const loaded = (await loadGame(db, game.id))!
      prepare.mockClear()
      await save(loaded, updateSettings(loaded, { ...settings, expansionIds: ['pok'] }, catalogue))
      const touched = prepare.mock.calls.map(([query]) => query)
      expect(touched.some((query) => query.includes('game_expansion'))).toBe(true)
    } finally {
      prepare.mockRestore()
    }
  })

  it('leaves the settings rows alone for other changes before the draft starts', async () => {
    const game = await create(3)
    const prepare = vi.spyOn(env.DB, 'prepare')
    try {
      await saveGame(db, env.DB, game, updateDetails(game, { title: 'Renamed', plannedDate: null, note: '' }))
      const touched = prepare.mock.calls.map(([query]) => query)
      expect(touched.filter((query) => /game_expansion|"draft"/.test(query))).toEqual([])
    } finally {
      prepare.mockRestore()
    }
  })

  it.each([
    ['only deletes rows', (game: Game) => removePlayer(game, game.players[3]!.id, catalogue, chance)],
    ['changes player rows', (game: Game) => addPlayer(game, 'Late', catalogue, chance)],
    ['changes only the game row', (game: Game) => updateDetails(game, { title: 'Gone', plannedDate: null, note: '' })],
  ])('reports a game deleted before a save that %s', async (_name, change) => {
    const game = await create(4)
    await db.deleteFrom('game').where('id', '=', game.id).execute()
    const saved = saveGame(db, env.DB, game, change(game))
    await expect(saved).rejects.toMatchObject({ code: 'not_found' })
  })
})
