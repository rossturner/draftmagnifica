import { describe, expect, it } from 'vitest'
import {
  addPlayer,
  createGame,
  leftoverTurn,
  removePlayer,
  renamePlayer,
  replacePlayer,
  resetLink,
  setSeats,
  setSpeaker,
  startDraft,
  submitBan,
  submitPick,
  submitRanking,
  updateDetails,
  updateSettings,
} from '../../worker/draft/game.ts'
import { type Game, GameError } from '../../worker/draft/model.ts'
import { as, catalogue, failure, newGame, organiser, rankAll, ranking, seeded, settings, unshuffled } from './support.ts'

const ids = (game: Game) => game.players.map((p) => p.id)
const same = ['base-1', 'base-2', 'base-3', 'base-4']

it('names its errors', () => {
  expect(new GameError('invalid', 'Nope.').name).toBe('GameError')
})

describe('creating a game', () => {
  const create = (organiserSeat: number | null) =>
    createGame(
      { ...settings, title: 'Test', plannedDate: null, playerNames: ['A', 'B', 'C'], organiserSeat },
      'organiser',
      '2026-01-01T00:00:00.000Z',
      catalogue,
      seeded(),
    )

  it.each([0, 4, 1.5, -1])('refuses organiser seat %s', (seat) => {
    expect(failure(() => create(seat))).toEqual({
      code: 'invalid',
      message: "The organiser's seat must be one of the players.",
    })
  })

  it('marks the player in the organiser seat', () => {
    expect(create(3).players.map((p) => p.isOrganiser)).toEqual([false, false, true])
    expect(create(null).players.some((p) => p.isOrganiser)).toBe(false)
  })
})

describe('organiser changes', () => {
  it('updates the title and date', () => {
    expect(updateDetails(newGame(3), { title: 'New', plannedDate: '2027-02' })).toMatchObject({
      title: 'New',
      plannedDate: '2027-02',
    })
  })

  it('renames a player and resets only their link', () => {
    const game = newGame(3)
    const b = game.players[1]!.id
    const renamed = renamePlayer(game, b, 'Bea')
    expect(renamed.players.map((p) => p.name)).toEqual(['Player 1', 'Bea', 'Player 3'])
    expect(resetLink(renamed, b).players.map((p) => p.linkVersion)).toEqual([1, 2, 1])
    expect(failure(() => renamePlayer(game, 'nobody', 'X')).code).toBe('not_found')
  })

  it('refuses seats that name a player twice', () => {
    const game = newGame(3)
    const [a, b] = ids(game) as [string, string]
    expect(failure(() => setSeats(game, [a, a, b]))).toEqual({ code: 'conflict', message: 'The players have changed.' })
  })

  it('keeps a chosen speaker only while the organiser chooses', () => {
    const game = newGame(3, { speakerMode: 'organiser' })
    const chosen = setSpeaker(game, game.players[1]!.id)
    expect(updateSettings(chosen, { ...settings, speakerMode: 'organiser' }, catalogue).speakerPlayerId).toBe(
      game.players[1]!.id,
    )
    expect(updateSettings(chosen, { ...settings, speakerMode: 'random' }, catalogue).speakerPlayerId).toBeNull()
  })

  it('adds a player before the draft starts', () => {
    const game = addPlayer(newGame(3), 'Late', catalogue, seeded())
    expect(game.stage).toBe('setting_up')
    expect(game.players[3]).toMatchObject({ name: 'Late', seat: 4, dealt: [], joinedAfterBans: false })
  })

  it('explains that a set size is too large for one more player', () => {
    const game = newGame(3, { method: 'dealt_sets', setSize: 5, setsVisible: true })
    expect(failure(() => addPlayer(game, 'Late', catalogue, seeded()))).toEqual({
      code: 'invalid',
      message: 'With one more player, each can be dealt at most 4 factions. Lower the set size first.',
    })
  })
})

describe('removing the speaker', () => {
  it('draws a new speaker when the speaker was random', () => {
    const game = startDraft(newGame(4, { speakerMode: 'random' }), catalogue, seeded(3))
    const after = removePlayer(game, game.speakerPlayerId!, catalogue, seeded(4))
    expect(ids(after)).toContain(after.speakerPlayerId)
  })

  it('leaves no speaker when the organiser had chosen one', () => {
    const game = newGame(4, { speakerMode: 'organiser' })
    const chosen = setSpeaker(game, game.players[2]!.id)
    expect(removePlayer(chosen, game.players[2]!.id, catalogue, seeded()).speakerPlayerId).toBeNull()
  })
})

describe('the leftover turn', () => {
  it('passes on when the player whose turn it is leaves, and finishes once nobody is waiting', () => {
    let game = rankAll(ranking(6), Array(6).fill(same))
    const [e, f] = ids(game).slice(4) as [string, string]
    expect(leftoverTurn(game)!.id).toBe(e)
    game = removePlayer(game, e, catalogue, seeded())
    expect(leftoverTurn(game)!.id).toBe(f)
    game = removePlayer(game, f, catalogue, seeded())
    expect(game.stage).toBe('ready')
    expect(game.players.every((p) => p.result!.colourId)).toBe(true)
  })
})

describe('checking choices', () => {
  it('refuses a ban of a faction outside the game', () => {
    const game = startDraft(newGame(3), catalogue, unshuffled)
    const a = game.players[0]!.id
    expect(failure(() => submitBan(game, as(a), a, 'pok-1', catalogue, seeded()))).toEqual({
      code: 'invalid',
      message: "That faction isn't in this game.",
    })
  })

  it('refuses colours when players are not choosing them', () => {
    const game = ranking(3)
    const a = game.players[0]!.id
    expect(failure(() => submitRanking(game, as(a), a, same, ['red'], catalogue, seeded()))).toEqual({
      code: 'invalid',
      message: "Players aren't choosing colours in this game.",
    })
  })

  it.each(['teal', 'orange'])('refuses the colour %s, which is not in this game', (colour) => {
    const game = ranking(3, { colourMode: 'players' })
    const a = game.players[0]!.id
    expect(failure(() => submitRanking(game, as(a), a, same, [colour], catalogue, seeded()))).toEqual({
      code: 'invalid',
      message: "That colour isn't available.",
    })
  })
})

describe('players choosing colours', () => {
  it('gives colours by each ranking in priority order, then by faction', () => {
    let game = ranking(3, { colourMode: 'players' })
    const lists = [
      ['base-1', 'base-5', 'base-6'],
      ['base-2', 'base-5', 'base-6'],
      ['base-3', 'base-5', 'base-6'],
    ]
    for (const [i, p] of game.players.entries()) {
      const colours = i === 2 ? [] : ['purple', 'blue']
      game = submitRanking(game, as(p.id), p.id, lists[i]!, colours, catalogue, unshuffled)
    }
    expect(game.stage).toBe('ready')
    const byPriority = [...game.players].sort((a, b) => a.result!.priorityPosition! - b.result!.priorityPosition!)
    const colourOf = (id: string) => game.players.find((p) => p.id === id)!.result!.colourId
    const choosers = byPriority.filter((p) => p.colourIds.length > 0).map((p) => colourOf(p.id))
    expect(choosers).toEqual(['purple', 'blue'])
    expect(colourOf(game.players[2]!.id)).toBe('green')
  })
})

describe('the organiser as a player', () => {
  it('lets the organiser join as a new player', () => {
    const game = addPlayer(newGame(3), 'Olive', catalogue, seeded(8), true)
    expect(game.players.map((p) => p.isOrganiser)).toEqual([false, false, false, true])
  })

  it('lets the organiser take over a seat', () => {
    const game = newGame(3)
    const after = replacePlayer(game, game.players[1]!.id, 'Olive', true)
    expect(after.players[1]).toMatchObject({ name: 'Olive', isOrganiser: true, linkVersion: 2 })
  })

  it('allows only one player to be the organiser', () => {
    const game = addPlayer(newGame(3), 'Olive', catalogue, seeded(8), true)
    const again = { code: 'invalid', message: "You're already one of the players." }
    expect(failure(() => addPlayer(game, 'Again', catalogue, seeded(9), true))).toEqual(again)
    expect(failure(() => replacePlayer(game, game.players[0]!.id, 'Again', true))).toEqual(again)
    expect(replacePlayer(game, game.players[3]!.id, 'Olive', true).players[3]!.isOrganiser).toBe(true)
  })

  it('stops the organiser being a player when someone else takes their seat', () => {
    const game = addPlayer(newGame(3), 'Olive', catalogue, seeded(8), true)
    expect(replacePlayer(game, game.players[3]!.id, 'Dee').players[3]!.isOrganiser).toBe(false)
  })
})

describe('organiser picks', () => {
  const dealt = (setsVisible: boolean) =>
    startDraft(newGame(3, { method: 'dealt_sets', setSize: 3, setsVisible }), catalogue, seeded())

  it("picks at random from a player's hidden set", () => {
    const game = dealt(false)
    const a = game.players[0]!
    for (const k of [0, 1, 2]) {
      const chance = { ...seeded(), int: (below: number) => (below === 3 ? k : 0) }
      const pick = submitPick(game, organiser, a.id, null, [], catalogue, chance).players[0]!.pick
      expect(pick).toEqual({ factionId: a.dealt[k], byOrganiser: true })
    }
  })

  it('answers the same whether or not a named faction is in a hidden set', () => {
    const game = dealt(false)
    const [a, b] = game.players as [Game['players'][0], Game['players'][0]]
    const refusal = { code: 'invalid', message: "Pick a faction from this player's set." }
    expect(failure(() => submitPick(game, organiser, a.id, a.dealt[0]!, [], catalogue, seeded()))).toEqual(refusal)
    expect(failure(() => submitPick(game, organiser, a.id, b.dealt[0]!, [], catalogue, seeded()))).toEqual(refusal)
    expect(failure(() => submitPick(game, organiser, a.id, 'nonsense', [], catalogue, seeded()))).toEqual(refusal)
  })

  it('needs the organiser to name the faction when sets are visible', () => {
    const game = dealt(true)
    const a = game.players[0]!
    expect(failure(() => submitPick(game, organiser, a.id, null, [], catalogue, seeded())).code).toBe('invalid')
    const picked = submitPick(game, organiser, a.id, a.dealt[2]!, [], catalogue, seeded())
    expect(picked.players[0]!.pick).toEqual({ factionId: a.dealt[2], byOrganiser: true })
  })

  it('needs a player to name their own faction', () => {
    const game = dealt(false)
    const a = game.players[0]!
    expect(failure(() => submitPick(game, as(a.id), a.id, null, [], catalogue, seeded()))).toEqual({
      code: 'invalid',
      message: 'Choose a faction.',
    })
  })
})
