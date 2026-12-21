import { beforeEach, describe, expect, it, vi } from 'vitest'
import { type Game, GameError } from '../../worker/draft/model.ts'
import {
  addPlayer,
  assignFaction,
  confirmAssignments,
  createGame,
  removePlayer,
  replacePlayer,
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
import { insertGame, listGames, loadGame, saveGame, StaleGame } from '../../worker/db/games.ts'
import { placeSystem, savedOf, setMap, settleMap, turnOf, undoPlacement } from '../../worker/draft/map.ts'
import { boardBySlug } from '../../worker/map/boards.ts'
import { deal } from '../../worker/map/deal.ts'
import { starting, usualOptions, writeSaved } from '../../worker/map/link.ts'
import { usualWeights } from '../../worker/map/value.ts'
import { pickMilty, pickTurn } from '../../worker/milty/draft.ts'
import { usualRules } from '../../worker/milty/rules.ts'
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
  const input = { ...settings, ...changes, title: 'Test', plannedDate: null, note: '', playerNames }
  const game = createGame(input, organiserId, '2026-01-01T00:00:00.000Z', catalogue, chance)
  await insertGame(db, env.DB, game)
  return stored(game)
}

async function stored(expected: Game): Promise<Game> {
  const loaded = (await loadGame(db, env.DB, expected.id))!
  const tidy = (g: Game) => ({
    ...g,
    version: 0,
    map: g.map && writeSaved(g.map),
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
  game = await save(game, updateSettings(game, { ...dealt, expansionIds: ['te'] }, catalogue, seeded()))
  game = await save(game, startDraft(game, catalogue, chance))
  for (const p of game.players) {
    game = await save(game, submitPick(game, as(p.id), p.id, p.dealt[0]!, [], catalogue, chance))
  }
  expect(game.stage).toBe('ready')
  game = await save(game, addPlayer(game, 'Late', catalogue, chance))
  expect(game.stage).toBe('picking')
})

it('stores an assigned faction, a change to it and its removal', async () => {
  let game = await create(3, { method: 'assigned', speakerMode: 'table' })
  game = await save(game, startDraft(game, catalogue, chance))
  for (const factionId of ['arborec', 'winnu', null]) game = await save(game, assignFaction(game, game.players[0]!.id, factionId, catalogue))
  expect(game.players[0]!.result).toBeNull()
})

it('refuses to save over a newer version, and changes nothing', async () => {
  const game = await create(3)
  const started = await save(game, startDraft(game, catalogue, chance))
  const stale = saveGame(db, env.DB, game, { ...game, title: 'Stale' })
  await expect(stale).rejects.toBeInstanceOf(StaleGame)
  expect((await loadGame(db, env.DB, game.id))!).toEqual(started)
})

it('allows fifty games even when two are created at the same moment', async () => {
  await env.DB.prepare(
    `WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 49)
     INSERT INTO game (id, organiser_id, title, seat_mode, colour_mode, speaker_mode, stage, version, created_at)
     SELECT ?1 || i, ?1, 'Test', 'manual', 'random', 'random', 'setting_up', 1, '2026-01-01' FROM n`,
  ).bind(organiserId).run()
  const make = () => {
    const names = ['A', 'B', 'C']
    const input = { ...settings, title: 'Race', plannedDate: null, note: '', playerNames: names }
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
      const loaded = (await loadGame(db, env.DB, game.id))!
      prepare.mockClear()
      await save(loaded, updateSettings(loaded, { ...settings, expansionIds: ['pok'] }, catalogue, seeded()))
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

it('stores a changed map, and clears it when a site layout is chosen instead', async () => {
  const start = starting(boardBySlug.get('7-hyperlanes')!)
  const options = { ...usualOptions(start.map), minLegendary: 2 }
  const { map } = deal(start.map, new Set(), { ...options, expansions: ['pok', 'te'] }, chance)
  const link = writeSaved({ ...start, map, options, locked: Object.keys(map.tiles).slice(0, 2).sort(), weights: { ...usualWeights, tech: 3 }, name: 'Seven' })
  let game = await create(7, { expansionIds: ['pok', 'te'], systemMode: 'organiser', mapVisibility: 'factions' })
  game = await save(game, setMap(game, { slug: null, link }))
  expect(writeSaved(game.map!)).toBe(link)
  game = await save(game, setMap(game, { slug: '7-no-hyperlanes', link: null }))
  expect(game.map).toBeNull()
})

it('stores hands, extra systems and placements as they are made, taken back, finished, edited and cleared', async () => {
  const organiserActor = { organiser: true, playerId: null }
  let game = await create(7, { systemMode: 'players', speakerMode: 'random', method: 'assigned', expansionIds: ['pok'], layout: { slug: '7-standard', link: null } })
  game = await save(game, startDraft(game, catalogue, chance))
  const factions = ['arborec', 'winnu', 'empyrean', 'nomad', 'xxcha-kingdom', 'argent-flight', 'titans-of-ul']
  for (const [i, p] of game.players.entries()) game = assignFaction(game, p.id, factions[i]!, catalogue)
  game = await save(game, settleMap(confirmAssignments(game, catalogue, chance), chance))
  expect(game.build!.extras.length).toBeGreaterThan(0)
  const place = (g: Game) => placeSystem(g, organiserActor, { position: g.build!.placements.length, ...turnOf(g)!.offers[0]! })
  game = await save(game, place(game))
  game = await save(game, place(game))
  game = await save(game, undoPlacement(game, organiserActor, 2))
  expect(game.build!.placements).toHaveLength(1)
  game = await save(game, replacePlayer(game, game.build!.placements[0]!.playerId, 'Marcus'))
  let built = game
  while (turnOf(built)) built = place(built)
  const link = writeSaved(savedOf(built))
  game = await save(game, built)
  game = await save(game, setMap(game, { slug: null, link, openedFrom: link }))
  expect(game.build!.closed).toBe(true)
  expect(game.build!.placements.length).toBeGreaterThan(30)
  game = await save(game, addPlayer(game, 'Late', catalogue, chance))
  expect(game.build).toBeNull()
  expect(game.map).toBeNull()
})

it('loads one hand for each player when the hands are empty', async () => {
  const game = await create(3, { systemMode: 'players', speakerMode: 'random' })
  await save(game, { ...game, build: { hands: [[], [], []], extras: ['19', '20', '21'], placements: [], closed: false } })
})

it('saves and loads a Milty draft part-way through', async () => {
  const input = { ...settings, expansionIds: ['pok', 'te'], setup: 'milty' as const, milty: { style: 'milty' as const, sliceCount: 7, poolSize: 9, bans: false, source: 'random' as const, orderMode: 'random' as const, rules: { ...usualRules, minLegendary: 2 } }, title: 'Milty', plannedDate: null, note: '', playerNames: ['Hannah', 'Marcus', 'Priya', 'Rachel', 'Thomas', 'Georgia'] }
  const created = createGame(input, organiserId, '2026-01-01T00:00:00.000Z', catalogue, chance)
  await insertGame(db, env.DB, created)
  const begun = startDraft(created, catalogue, chance)
  await saveGame(db, env.DB, created, begun)
  const loaded = (await loadGame(db, env.DB, created.id))!
  const turn = pickTurn(loaded)!
  const sliced = pickMilty(loaded, as(turn.playerId), 0, { kind: 'slice', slice: 3 }, catalogue, chance)
  const picked = pickMilty(sliced, as(pickTurn(sliced)!.playerId), 1, { kind: 'faction', factionId: sliced.draftState!.pool[2]! }, catalogue, chance)
  await saveGame(db, env.DB, loaded, picked)
  const again = (await loadGame(db, env.DB, created.id))!
  expect(again.setup).toBe('milty')
  expect(again.milty).toEqual(input.milty)
  expect(again.draftState).toEqual(picked.draftState)
  await db.updateTable('game').set({ stage: 'ready', system_mode: 'players' }).where('id', '=', created.id).execute()
  const [listed] = await listGames(db, organiserId)
  expect(listed).toMatchObject({ setup: 'milty', method: null, building: false })
})
