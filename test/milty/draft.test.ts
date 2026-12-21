import { describe, expect, it } from 'vitest'
import { type Actor, addPlayer, createGame, removePlayer, restartDraft, setSpeaker, startDraft, submitBan, updateGame, updateSettings } from '../../worker/draft/game.ts'
import { boardBySlug } from '../../worker/map/boards.ts'
import { deal } from '../../worker/map/deal.ts'
import { readSaved, starting, usualOptions, writeSaved } from '../../worker/map/link.ts'
import type { Game, MiltySettings, Settings } from '../../worker/draft/model.ts'
import { viewGame } from '../../worker/draft/view.ts'
import { viewScreen } from '../../worker/play/view.ts'
import { mapOf, setMap } from '../../worker/draft/map.ts'
import { miltySeat, pickMilty, pickTurn, rerollSharedSystems, rerollSlices, setSliceRules, takeBackPick } from '../../worker/milty/draft.ts'
import { usualRules } from '../../worker/milty/rules.ts'
import { slotsOf } from '../../worker/milty/slots.ts'
import { fixedSpaces, usualRulesFor } from '../../worker/milty/styles.ts'
import { as, catalogue, failure, organiser, seeded, settings, unshuffled } from '../draft/support.ts'

const miltySettings = (changes: Partial<MiltySettings> = {}): MiltySettings => ({ style: 'milty', sliceCount: 7, poolSize: 9, bans: false, source: 'random', orderMode: 'random', rules: usualRules, ...changes })

function milty(count = 6, changes: Partial<MiltySettings> = {}, more: Partial<Settings> = {}, pasted: string | null = null): Game {
  const playerNames = Array.from({ length: count }, (_, i) => `Player ${i + 1}`)
  const input = { ...settings, expansionIds: ['pok', 'te'], setup: 'milty' as const, milty: miltySettings({ sliceCount: count + 1, poolSize: count + 3, ...changes }), ...more, title: 'Milty', plannedDate: null, note: '', playerNames, pasted }
  return createGame(input, 'organiser', '2026-01-01T00:00:00.000Z', catalogue, seeded(2))
}

describe('setting up', () => {
  it('makes the slices when the game is created and shows them only to the organiser before the start', () => {
    const game = milty()
    expect(game.draftState!.slices).toHaveLength(7)
    expect(viewGame(game, organiser, catalogue).milty!.slices).toHaveLength(7)
    expect(viewGame(game, as(game.players[0]!.id), catalogue).milty!.slices).toEqual([])
  })

  it('refuses Milty outside 4 to 8 players, without Prophecy of Kings, or for 4 players without Thunder’s Edge', () => {
    expect(failure(() => milty(3)).code).toBe('invalid')
    expect(failure(() => milty(6, {}, { expansionIds: [] })).code).toBe('invalid')
    expect(failure(() => milty(4, {}, { expansionIds: ['pok'] })).code).toBe('invalid')
    expect(milty(4).players).toHaveLength(4)
  })

  it('uses pasted slices exactly and refuses fewer than the players', () => {
    const lines = ['26, 41, 69, 77, 30', '64, 43, 27, 67, 59', '65, 44, 28, 68, 60', '66, 45, 29, 39, 61', '72, 46, 31, 40, 62', '73, 47, 32, 42, 63']
    const game = milty(6, { source: 'pasted' }, {}, lines.join('\n'))
    expect(game.draftState!.slices[0]).toEqual(['26', '41', '69', '77', '30'])
    expect(failure(() => milty(6, { source: 'pasted' }, {}, lines.slice(0, 5).join('\n'))).code).toBe('invalid')
  })

  it('keeps slices that pass when the rules change, and keeps them all when a player is added', () => {
    const game = milty()
    const before = game.draftState!.slices
    const added = addPlayer(game, 'Georgia', catalogue, seeded(3))
    expect(added.draftState!.slices.slice(0, 7)).toEqual(before)
    expect(added.milty!.sliceCount).toBeGreaterThanOrEqual(7)
    const grown = milty(6, { sliceCount: 6, poolSize: 6 })
    const players = [...grown.players.map((p) => ({ id: p.id, name: p.name })), { id: null, name: 'Georgia' }, { id: null, name: 'Thomas' }]
    const eight = updateGame(grown, { ...grown, players, pasted: null }, catalogue, seeded(5))
    expect(eight.milty).toMatchObject({ sliceCount: 8, poolSize: 8 })
    expect(eight.draftState!.slices.slice(0, 6)).toEqual(grown.draftState!.slices)
    expect(eight.draftState!.slices).toHaveLength(8)
    const looser = setSliceRules(game, { ...usualRules, minValue: 0, maxValue: 40 }, seeded(4))
    expect(looser.draftState!.slices).toEqual(before)
  })

  it('shows no player in a seat before the draft, while the organiser still sees the pick order', () => {
    const game = milty(6, { orderMode: 'manual' })
    const order = [...game.players].sort((a, b) => a.seat - b.seat).map((p) => p.id)
    for (const actor of [organiser, as(game.players[0]!.id)]) expect(viewGame(game, actor, catalogue).players.map((p) => p.seat)).toEqual(Array(6).fill(null))
    expect(viewGame(game, organiser, catalogue).players.map((p) => p.id)).toEqual(order)
    expect(viewScreen(game).players.map((p) => p.seat)).toEqual(Array(6).fill(null))
  })

  it('rerolls one slice and keeps the others', () => {
    const game = milty()
    const after = rerollSlices(game, 2, seeded(8))
    expect(after.draftState!.slices.filter((_, i) => i !== 2)).toEqual(game.draftState!.slices.filter((_, i) => i !== 2))
    expect(after.draftState!.slices[2]).not.toEqual(game.draftState!.slices[2])
  })
})

const started = (count = 6, changes: Partial<MiltySettings> = {}) => startDraft(milty(count, changes), catalogue, unshuffled)
const turnOf = (game: Game) => pickTurn(game)!
const take = (game: Game, pick: Parameters<typeof pickMilty>[3], actor: Actor = as(turnOf(game).playerId)) => pickMilty(game, actor, game.draftState!.picks.length, pick, catalogue, seeded(6))
function draftAll(game: Game): Game {
  const P = game.players.length
  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < P; i++) {
      if (!pickTurn(game)) return game
      const position = game.draftState!.picks.length
      const kind = (['faction', 'slice', 'seat'] as const)[(round + i) % 3]!
      const { playerId } = turnOf(game)
      const mine = game.draftState!.picks.filter((p) => p.playerId === playerId).map((p) => p.kind)
      const need = mine.includes(kind) ? (['faction', 'slice', 'seat'] as const).find((k) => !mine.includes(k))! : kind
      const taken = game.draftState!.picks
      const pick = need === 'faction' ? { kind: need, factionId: game.draftState!.pool.find((f) => !taken.some((p) => p.kind === 'faction' && p.factionId === f))! }
        : need === 'slice' ? { kind: need, slice: game.draftState!.slices.findIndex((_, s) => !taken.some((p) => p.kind === 'slice' && p.slice === s)) }
          : { kind: need, seat: Array.from({ length: P }, (_, s) => s).find((s) => !taken.some((p) => p.kind === 'seat' && p.seat === s))! }
      game = pickMilty(game, as(playerId), position, pick, catalogue, seeded(6 + position))
    }
  }
  return game
}

describe('the draft', () => {
  it('runs the picks in snake order, forward, back and forward again', () => {
    const game = started()
    const ids = game.draftState!.order
    const turns: string[] = []
    let g = game
    for (let n = 0; n < 18; n++) {
      turns.push(turnOf(g).playerId)
      g = { ...g, draftState: { ...g.draftState!, picks: [...g.draftState!.picks, { kind: 'seat', seat: n, playerId: turnOf(g).playerId, madeBy: 'player' }] } }
    }
    expect(turns).toEqual([...ids, ...[...ids].reverse(), ...ids])
  })

  it('ends with factions, seats from the picks, a speaker in seat 1, colours and the slices on the map', () => {
    const done = draftAll(started())
    expect(done.stage).toBe('ready')
    const seatPick = (id: string) => done.draftState!.picks.find((p) => p.playerId === id && p.kind === 'seat')!
    for (const p of done.players) {
      expect(p.result!.factionId).toBeTruthy()
      expect(p.result!.colourId).toBeTruthy()
      expect(p.seat).toBe((seatPick(p.id) as { seat: number }).seat + 1)
    }
    expect(done.players.find((p) => p.seat === 1)!.id).toBe(done.speakerPlayerId)
    const tiles = mapOf(done).tiles
    for (const p of done.players) {
      const slice = (done.draftState!.picks.find((q) => q.playerId === p.id && q.kind === 'slice') as { slice: number }).slice
      slotsOf(6)[p.seat - 1]!.forEach((key, slot) => expect(tiles[key]).toBe(done.draftState!.slices[slice]![slot]))
    }
  })

  it('refuses a pick out of turn, a second pick of the same kind, a taken item and a stale position', () => {
    let game = started()
    const other = game.draftState!.order[1]!
    expect(failure(() => take(game, { kind: 'seat', seat: 0 }, as(other))).message).toMatch('not your turn')
    game = take(game, { kind: 'seat', seat: 0 })
    expect(failure(() => take(game, { kind: 'seat', seat: 0 })).message).toMatch('taken')
    expect(failure(() => pickMilty(game, as(turnOf(game).playerId), 0, { kind: 'seat', seat: 1 }, catalogue, seeded())).message).toMatch('Another pick has been made')
    for (let slice = 0; slice < 4; slice++) game = take(game, { kind: 'slice', slice })
    const last = turnOf(game).playerId
    game = take(game, { kind: 'seat', seat: 1 })
    expect(turnOf(game).playerId).toBe(last)
    expect(failure(() => take(game, { kind: 'seat', seat: 2 })).message).toMatch('already has a seat')
  })

  it('lets the organiser pick for the player whose turn it is', () => {
    const game = started()
    const { playerId } = turnOf(game)
    const after = take(game, { kind: 'slice', slice: 0 }, organiser)
    expect(after.draftState!.picks[0]).toMatchObject({ playerId, madeBy: 'organiser', kind: 'slice', slice: 0 })
  })

  it('lets a player take back their pick only until the next pick, and the organiser at any time', () => {
    let game = started()
    const firstId = turnOf(game).playerId
    game = take(game, { kind: 'seat', seat: 0 })
    expect(takeBackPick(game, as(firstId), 1).draftState!.picks).toHaveLength(0)
    game = take(game, { kind: 'seat', seat: 1 })
    expect(failure(() => takeBackPick(game, as(firstId), 2)).code).toBe('conflict')
    expect(takeBackPick(game, organiser, 2).draftState!.picks).toHaveLength(1)
  })

  it('takes back the final pick and reopens the draft for it', () => {
    const done = draftAll(started())
    const last = done.draftState!.picks.findLast((p) => p.madeBy !== 'site')!
    const reopened = takeBackPick(done, organiser, done.players.length * 3)
    expect(reopened).toMatchObject({ stage: 'picking', speakerPlayerId: null })
    expect(reopened.players.every((p) => p.result === null)).toBe(true)
    expect(turnOf(reopened).playerId).toBe(last.playerId)
    const { playerId: _, madeBy: __, ...pick } = last
    expect(take(reopened, pick).stage).toBe('ready')
  })

  it('shows Milty bans to everyone as soon as they are submitted, then draws the pool from the factions left', () => {
    let game = started(6, { bans: true })
    expect(game.stage).toBe('banning')
    const [a, b] = game.players
    game = submitBan(game, as(a!.id), a!.id, 'base-1', catalogue, seeded())
    expect(viewGame(game, as(b!.id), catalogue).players.find((p) => p.id === a!.id)!.ban).toEqual({ factionId: 'base-1', byOrganiser: false })
    for (const p of game.players.slice(1)) game = submitBan(game, as(p.id), p.id, null, catalogue, seeded())
    expect(game.stage).toBe('picking')
    expect(game.draftState!.pool).toHaveLength(9)
    expect(game.draftState!.pool).not.toContain('base-1')
  })

  it('sends each player their picked seat during the draft, and clears everything on restart', () => {
    let game = started()
    const { playerId } = turnOf(game)
    game = take(game, { kind: 'seat', seat: 2 })
    expect(miltySeat(game, playerId)).toBe(2)
    expect(viewGame(game, organiser, catalogue).players.find((p) => p.id === playerId)!.seat).toBe(3)
    expect(viewGame(game, organiser, catalogue).players.filter((p) => p.seat !== null)).toHaveLength(1)
    const restarted = restartDraft(draftAll(started()))
    expect(restarted.stage).toBe('setting_up')
    const ordered = startDraft(milty(6, { orderMode: 'manual' }), catalogue, seeded(4))
    const order = ordered.draftState!.order
    const again = restartDraft(draftAll(ordered))
    expect(again.players.map((p) => p.seat)).toEqual(again.players.map((p) => order.indexOf(p.id) + 1))
    expect(restarted.draftState).toMatchObject({ pool: [], order: [], picks: [] })
    expect(restarted.draftState!.slices).toHaveLength(7)
    expect(restarted.mapRevealed).toBe(false)
    expect(mapOf(restarted).tiles).toEqual({})
  })

  it('refuses adding or removing a player once the draft has started', () => {
    expect(failure(() => addPlayer(started(), 'Georgia', catalogue, seeded())).code).toBe('conflict')
    expect(failure(() => removePlayer(started(), started().players[0]!.id, catalogue, seeded())).code).toBe('conflict')
  })
})

describe('switching a game to Milty', () => {
  it('sends no map or speaker left from the standard setup', () => {
    const start = starting(boardBySlug.get('6-standard')!)
    const options = usualOptions(start.map)
    const map = deal(start.map, new Set(), { ...options, expansions: ['pok', 'te'] }, seeded()).map
    const link = writeSaved({ ...start, name: 'Old map', locked: Object.keys(map.tiles).slice(0, 3).sort(), options, map })
    const standard = { ...settings, expansionIds: ['pok', 'te'], systemMode: 'organiser' as const, speakerMode: 'organiser' as const }
    const laid = createGame({ ...standard, title: 'Milty', plannedDate: null, note: '', playerNames: ['Hannah', 'Marcus', 'Priya', 'Rachel', 'Thomas', 'Georgia'], layout: { slug: '6-standard', link: null } }, 'organiser', '2026-01-01T00:00:00.000Z', catalogue, seeded(2))
    const made = setMap(laid, { slug: null, link })
    const chosen = setSpeaker(made, made.players[1]!.id)
    const switched = updateSettings(chosen, { ...standard, setup: 'milty', milty: miltySettings() }, catalogue, seeded(3))
    const sent = viewGame(switched, organiser, catalogue).map
    const saved = readSaved(sent.link)!
    expect(saved.name).toBeUndefined()
    expect(saved.locked).toEqual([])
    expect(saved.map.tiles).toEqual({})
    expect(sent.own).toBe(false)
    expect(sent.layoutSlug).toBe('6-standard')
    expect(switched.speakerPlayerId).toBeNull()
  })
})

describe('variants', () => {
  it('makes EQ slices and fixed systems, hides the fixed systems from players before the start, and joins them to the map after', () => {
    const game = milty(6, { style: 'eq', rules: usualRulesFor.eq })
    expect(game.draftState!.slices.every((s) => s.length === 4)).toBe(true)
    expect(Object.keys(game.draftState!.fixed)).toHaveLength(6)
    const player = as(game.players[0]!.id)
    expect(viewGame(game, player, catalogue).milty!.fixed).toEqual({})
    expect(viewGame(game, organiser, catalogue).milty!.fixed).toEqual(game.draftState!.fixed)
    const fixedTile = Object.values(game.draftState!.fixed)[0]!
    expect(JSON.stringify(viewGame(game, player, catalogue))).not.toContain(`"${fixedTile}"`)
    const started = startDraft(game, catalogue, seeded(9))
    expect(mapOf(started).tiles).toMatchObject(game.draftState!.fixed)
  })

  it('refuses a player change that Nucleus does not fit, and redraws the fixed systems on a change it does', () => {
    const game = milty(6, { style: 'nucleus', rules: usualRulesFor.nucleus })
    expect(failure(() => addPlayer(game, 'Georgia', catalogue, seeded(3))).code).toBe('invalid')
    const eq = milty(5, { style: 'eq', rules: usualRulesFor.eq })
    const added = addPlayer(eq, 'Georgia', catalogue, seeded(3))
    expect(Object.keys(added.draftState!.fixed).sort()).toEqual(fixedSpaces('eq', 6).sort())
    const removed = removePlayer(added, added.players[0]!.id, catalogue, seeded(3))
    expect(Object.keys(removed.draftState!.fixed).sort()).toEqual(fixedSpaces('eq', 5).sort())
  })

  it('asks for the slices again when the style changes and the old pasted lines no longer fit', () => {
    const lines = ['26, 41, 69, 77, 30', '64, 43, 27, 67, 59', '65, 44, 28, 68, 60', '66, 45, 29, 39, 61', '72, 46, 31, 40, 62', '73, 47, 32, 42, 63']
    const game = milty(6, { source: 'pasted' }, {}, lines.join('\n'))
    const players = game.players.map((p) => ({ id: p.id, name: p.name }))
    const error = failure(() => updateGame(game, { ...game, players, pasted: null, milty: { ...game.milty!, style: 'eq', rules: usualRulesFor.eq } }, catalogue, seeded(2)))
    expect(error).toMatchObject({ code: 'invalid', field: 'pasted' })
  })

  it('refuses pasted slices that hold more legendary planets than the map allows, on the pasted slices', () => {
    const eq = ['26, 41, 98, 30', '64, 43, 27, 59', '65, 44, 28, 60', '66, 45, 29, 61', '72, 46, 97, 62', '73, 47, 32, 63', '74, 48, 33, 19']
    const eqError = failure(() => milty(6, { style: 'eq', rules: usualRulesFor.eq, source: 'pasted' }, {}, eq.join('\n')))
    expect(eqError).toMatchObject({ code: 'invalid', field: 'pasted' })
    expect(eqError.message).toMatch(/4 legendary planets/)
    const nucleus = ['65, 41, 26', '66, 43, 27', '97, 44, 28', '98, 45, 29', '99, 46, 30', '72, 47, 31', '73, 48, 32']
    const nucleusError = failure(() => milty(6, { style: 'nucleus', rules: usualRulesFor.nucleus, source: 'pasted' }, {}, nucleus.join('\n')))
    expect(nucleusError).toMatchObject({ code: 'invalid', field: 'pasted' })
    expect(nucleusError.message).toMatch(/5 legendary planets/)
  })

  it('keeps the Nucleus defaults for the rules Nucleus does not use, whatever is sent', () => {
    const game = milty(6, { style: 'nucleus', rules: { ...usualRulesFor.nucleus, minAlpha: 3, minLegendary: 2, maxLegendary: 0, highNext: 4 } })
    expect(game.milty!.rules).toEqual(usualRulesFor.nucleus)
    const ruled = setSliceRules(game, { ...usualRulesFor.nucleus, minBeta: 5, safePath: 6 }, seeded(4))
    expect(ruled.milty!.rules).toEqual(usualRulesFor.nucleus)
  })

  it('rerolls the shared systems only before the draft and keeps the slices, and refuses a game without them', () => {
    const game = milty(6, { style: 'eq', rules: usualRulesFor.eq })
    const after = rerollSharedSystems(game, seeded(4))
    expect(after.draftState!.slices).toEqual(game.draftState!.slices)
    expect(Object.keys(after.draftState!.fixed).sort()).toEqual(fixedSpaces('eq', 6).sort())
    const started = startDraft(game, catalogue, seeded(9))
    expect(failure(() => rerollSharedSystems(started, seeded(4))).code).toBe('conflict')
    expect(failure(() => rerollSharedSystems(milty(), seeded(4))).code).toBe('conflict')
  })
})

describe('automatic picks', () => {
  const lastSeat = (count = 4) => {
    let game = startDraft(milty(count), catalogue, seeded(9))
    while (pickTurn(game) && game.draftState!.picks.length < count * 3 - 1) {
      const turn = pickTurn(game)!
      const has = (kind: string) => game.draftState!.picks.some((p) => p.playerId === turn.playerId && p.kind === kind)
      const freeSeat = game.players.map((_, s) => s).find((s) => !game.draftState!.picks.some((p) => p.kind === 'seat' && p.seat === s))!
      const freeSlice = game.draftState!.slices.findIndex((_, i) => !game.draftState!.picks.some((p) => p.kind === 'slice' && p.slice === i))
      const freeFaction = game.draftState!.pool.find((f) => !game.draftState!.picks.some((p) => p.kind === 'faction' && p.factionId === f))!
      const pick = !has('slice') ? { kind: 'slice' as const, slice: freeSlice } : !has('faction') ? { kind: 'faction' as const, factionId: freeFaction } : { kind: 'seat' as const, seat: freeSeat }
      game = pickMilty(game, organiser, turn.position, pick, catalogue, seeded(1))
    }
    return game
  }

  it('makes the last seat pick automatically and finishes the draft', () => {
    const game = lastSeat()
    expect(game.stage).toBe('ready')
    expect(game.draftState!.picks.at(-1)).toMatchObject({ kind: 'seat', madeBy: 'site' })
  })

  it('takes back the automatic picks with the pick that led to them', () => {
    const game = lastSeat()
    const lastReal = game.draftState!.picks.findLastIndex((p) => p.madeBy !== 'site')
    const back = takeBackPick(game, organiser, game.draftState!.picks.length)
    expect(back.draftState!.picks).toHaveLength(lastReal)
    expect(back.stage).toBe('picking')
  })

  it('lets a player take back their own pick while every later pick is automatic', () => {
    const game = lastSeat()
    const real = game.draftState!.picks.findLast((p) => p.madeBy !== 'site')!
    expect(takeBackPick(game, as(real.playerId), game.draftState!.picks.length).draftState!.picks).not.toContainEqual(real)
  })
})
