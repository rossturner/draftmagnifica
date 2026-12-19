import { describe, expect, it } from 'vitest'
import {
  addPlayer,
  leftoverTurn,
  removePlayer,
  renamePlayer,
  resetLink,
  restartDraft,
  setSeats,
  setSpeaker,
  startDraft,
  submitBan,
  submitPick,
  submitRanking,
  updateDetails,
  updateGame,
  updateSettings,
} from '../../worker/draft/game.ts'
import { type Game, GameError } from '../../worker/draft/model.ts'
import { as, catalogue, failure, newGame, organiser, rankAll, ranking, seeded, settings, unshuffled } from './support.ts'

const ids = (game: Game) => game.players.map((p) => p.id)
const same = ['base-1', 'base-2', 'base-3', 'base-4']

it('names its errors', () => {
  expect(new GameError('invalid', 'Nope.').name).toBe('GameError')
})

describe('organiser changes', () => {
  it('updates the title, date and note', () => {
    const details = { title: 'New', plannedDate: '2027-02', note: 'Bring snacks.' }
    expect(updateDetails(newGame(3), details)).toMatchObject({
      title: 'New',
      plannedDate: '2027-02',
      note: 'Bring snacks.',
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
      message: 'With one more player, each player can be offered at most 4 factions. Offer fewer factions first.',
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

describe("removing the speaker who was the draft's lowest choice", () => {
  it('passes the token on by depth first, then by the latest in the draw', () => {
    const game = { ...newGame(5, { speakerMode: 'draft' }), stage: 'ready' as const }
    const received = [
      [1, 5],
      [1, 5],
      [3, 1],
      [3, 3],
      [2, 4],
    ] as const
    const players = game.players.map((p, i) => ({
      ...p,
      result: {
        factionId: `base-${i + 1}`,
        colourId: null,
        rankReceived: received[i]![0],
        drawPosition: received[i]![1],
        priorityPosition: i + 1,
        byOrganiser: false,
      },
    }))
    const speaking = { ...game, players, speakerPlayerId: players[0]!.id }
    const after = removePlayer(speaking, players[0]!.id, catalogue, seeded())
    expect(after.speakerPlayerId).toBe(players[3]!.id)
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
      message: 'That faction is not in this game.',
    })
  })

  it('refuses colours when players are not choosing them', () => {
    const game = ranking(3)
    const a = game.players[0]!.id
    expect(failure(() => submitRanking(game, as(a), a, same, ['red'], catalogue, seeded()))).toEqual({
      code: 'invalid',
      message: 'Players do not choose colours in this game.',
    })
  })

  it.each(['teal', 'orange'])('refuses the colour %s, which is not in this game', (colour) => {
    const game = ranking(3, { colourMode: 'players' })
    const a = game.players[0]!.id
    expect(failure(() => submitRanking(game, as(a), a, same, [colour], catalogue, seeded()))).toEqual({
      code: 'invalid',
      message: 'That colour is not available.',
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

describe('organiser picks', () => {
  const dealt = (setsVisible: boolean) =>
    startDraft(newGame(3, { method: 'dealt_sets', setSize: 3, setsVisible }), catalogue, seeded())

  it("refuses to pick for a player whose set is hidden, whatever faction is named", () => {
    const game = dealt(false)
    const [a, b] = game.players as [Game['players'][0], Game['players'][0]]
    const refusal = { code: 'forbidden', message: 'What each player has been offered is hidden. To choose for this player, open their link in a private window.' }
    for (const factionId of [a.dealt[0]!, b.dealt[0]!, 'nonsense', null]) {
      expect(failure(() => submitPick(game, organiser, a.id, factionId, [], catalogue, seeded()))).toEqual(refusal)
    }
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

describe('saving the whole game form', () => {
  const form = (game: Game) => ({
    ...settings,
    title: game.title,
    plannedDate: game.plannedDate,
    note: game.note,
    players: game.players.map((p) => ({ id: p.id as string | null, name: p.name })),
  })

  it('changes the details, the settings and the players together', () => {
    const game = newGame(4)
    const [a, b, , d] = game.players
    const after = updateGame(
      game,
      {
        ...form(game),
        title: 'Renamed',
        plannedDate: '2027-03',
        note: 'Doors at 10.',
        expansionIds: ['pok'],
        colourMode: 'random',
        players: [
          { id: d!.id, name: d!.name },
          { id: a!.id, name: 'Renamed player' },
          { id: null, name: 'New player' },
          { id: b!.id, name: b!.name },
        ],
      },
      catalogue,
      seeded(7),
    )
    expect(after).toMatchObject({ title: 'Renamed', plannedDate: '2027-03', note: 'Doors at 10.', colourMode: 'random' })
    expect(after.expansionIds).toEqual(['pok'])
    expect(after.players.map((p) => [p.name, p.seat])).toEqual([
      [d!.name, 1],
      ['Renamed player', 2],
      ['New player', 3],
      [b!.name, 4],
    ])
    expect(after.players[1]).toMatchObject({ id: a!.id, linkVersion: a!.linkVersion })
    expect(ids(game)).not.toContain(after.players[2]!.id)
  })

  it('returns the same player objects for players it does not change', () => {
    const game = newGame(3)
    const after = updateGame(game, { ...form(game), title: 'Only the title' }, catalogue, seeded())
    expect(after.players.every((p, i) => p === game.players[i])).toBe(true)
  })

  it('checks the settings against the new number of players', () => {
    const game = newGame(6)
    const seven = [...form(game).players, { id: null, name: 'Seventh' }]
    expect(failure(() => updateGame(game, { ...form(game), players: seven }, catalogue, seeded()))).toEqual({
      code: 'invalid',
      message: 'These expansions allow up to 6 players. Add Prophecy of Kings for 7 or 8.',
    })
    const withPok = updateGame(game, { ...form(game), players: seven, expansionIds: ['pok'] }, catalogue, seeded())
    expect(withPok.players).toHaveLength(7)
  })

  it("keeps the organiser's chosen speaker only while that player and setting remain", () => {
    const base = newGame(4, { speakerMode: 'organiser' })
    const game = setSpeaker(base, base.players[1]!.id)
    const kept = updateGame(game, { ...form(game), speakerMode: 'organiser' }, catalogue, seeded())
    expect(kept.speakerPlayerId).toBe(game.players[1]!.id)
    const without = form(game).players.filter((p) => p.id !== game.players[1]!.id)
    const removed = updateGame(game, { ...form(game), speakerMode: 'organiser', players: without }, catalogue, seeded())
    expect(removed.speakerPlayerId).toBeNull()
    expect(updateGame(game, form(game), catalogue, seeded()).speakerPlayerId).toBeNull()
  })

  it('refuses players it does not know, a player listed twice and an organiser who is not listed', () => {
    const game = newGame(3)
    const [a] = form(game).players
    const stranger = [...form(game).players.slice(1), { id: 'stranger', name: 'X' }]
    const twice = [...form(game).players, a!]
    for (const players of [stranger, twice]) {
      expect(failure(() => updateGame(game, { ...form(game), players }, catalogue, seeded()))).toEqual({
        code: 'conflict',
        message: 'The players have changed.',
      })
    }
  })

  it('is refused once the draft has started', () => {
    const game = startDraft(newGame(3), catalogue, unshuffled)
    expect(failure(() => updateGame(game, form(game), catalogue, seeded()))).toEqual({
      code: 'conflict',
      message: 'The draft has already started.',
    })
  })
})

describe('players the rules do not change', () => {
  it('keeps the same player when a random seat draw leaves them where they were', () => {
    const before = newGame(5, { seatMode: 'random' })
    const results = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((seed) =>
      startDraft(before, catalogue, seeded(seed)).players.map((p, i) => [p, before.players[i]!] as const),
    )
    const unmoved = results.filter(([after, was]) => after.seat === was.seat)
    expect(unmoved.length).toBeGreaterThan(0)
    expect(unmoved.every(([after, was]) => after === was)).toBe(true)
    expect(results.some(([after, was]) => after.seat !== was.seat)).toBe(true)
  })

  it('keeps the same player on a restart when they have nothing to clear', () => {
    const started = startDraft(newGame(3), catalogue, seeded())
    const banned = submitBan(started, as(started.players[0]!.id), started.players[0]!.id, 'base-1', catalogue, seeded())
    const restarted = restartDraft(banned)
    expect(restarted.players[0]!.ban).toBeNull()
    expect(restarted.players[1]).toBe(banned.players[1])
    expect(restarted.players[2]).toBe(banned.players[2])
  })
})
