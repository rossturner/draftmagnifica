import { describe, expect, it } from 'vitest'
import { addPlayer, assignFaction, confirmAssignments, removePlayer, replacePlayer, restartDraft, startDraft } from '../../worker/draft/game.ts'
import type { Game, Settings } from '../../worker/draft/model.ts'
import { catalogue, failure, newGame, seeded } from './support.ts'

const assigned = (count: number, changes: Partial<Settings> = {}) =>
  startDraft(newGame(count, { method: 'assigned', ...changes }), catalogue, seeded())

const give = (game: Game, factions: (string | null)[]) =>
  factions.reduce((g, factionId, i) => assignFaction(g, g.players[i]!.id, factionId, catalogue), game)

describe('factions assigned by the organiser', () => {
  it('starts in the choosing stage with nothing assigned', () => {
    const game = assigned(3)
    expect(game.stage).toBe('picking')
    expect(game.players.map((p) => p.result)).toEqual([null, null, null])
    expect(game.players.flatMap((p) => p.dealt)).toEqual([])
  })

  it('cannot be assigned before the draft starts', () => {
    const game = newGame(3, { method: 'assigned' })
    expect(failure(() => assignFaction(game, game.players[0]!.id, 'base-1', catalogue)).message).toBe('Start the draft before assigning factions.')
  })

  it('cannot be confirmed before the draft starts', () => {
    const game = newGame(3, { method: 'assigned' })
    expect(failure(() => confirmAssignments(game, catalogue, seeded())).message).toBe('Start the draft before assigning factions.')
  })

  it('assigns, changes and clears a faction without finishing the game', () => {
    let game = give(assigned(3), ['base-1', 'base-4', 'base-5'])
    expect(game.stage).toBe('picking')
    expect(game.players.map((p) => p.result!.factionId)).toEqual(['base-1', 'base-4', 'base-5'])
    expect(game.players.every((p) => p.result!.byOrganiser && p.result!.colourId === null)).toBe(true)
    game = assignFaction(game, game.players[0]!.id, 'base-2', catalogue)
    expect(game.players[0]!.result!.factionId).toBe('base-2')
    game = assignFaction(game, game.players[0]!.id, null, catalogue)
    expect(game.players[0]!.result).toBeNull()
    expect(game.stage).toBe('picking')
  })

  it('keeps the same object for players it does not change', () => {
    const before = assigned(3)
    const after = assignFaction(before, before.players[0]!.id, 'base-1', catalogue)
    expect(after.players[1]).toBe(before.players[1])
    expect(after.players[2]).toBe(before.players[2])
    expect(assignFaction(after, after.players[0]!.id, 'base-1', catalogue)).toBe(after)
  })

  it('refuses a faction another player holds, or one that is not in the game', () => {
    const game = give(assigned(3), ['base-1'])
    const taken = failure(() => assignFaction(game, game.players[1]!.id, 'base-1', catalogue))
    expect(taken).toEqual({ code: 'conflict', message: 'Another player has that faction.' })
    expect(failure(() => assignFaction(game, game.players[1]!.id, 'pok-1', catalogue)).message).toBe('That faction is not in this game.')
    expect(failure(() => assignFaction(game, 'nobody', 'base-2', catalogue)).code).toBe('not_found')
  })

  it('is refused in a game that uses another method', () => {
    const game = startDraft(newGame(3), catalogue, seeded())
    expect(failure(() => assignFaction(game, game.players[0]!.id, 'base-1', catalogue)).message).toBe('The organiser does not assign factions in this game.')
    expect(failure(() => confirmAssignments(game, catalogue, seeded())).message).toBe('The organiser does not assign factions in this game.')
  })

  it('is confirmed only once every player has a faction', () => {
    const partly = give(assigned(3), ['base-1', 'base-4'])
    expect(failure(() => confirmAssignments(partly, catalogue, seeded())).message).toBe('Give every player a faction first.')
    const game = confirmAssignments(give(partly, ['base-1', 'base-4', 'base-5']), catalogue, seeded())
    expect(game.stage).toBe('ready')
    expect(game.players.map((p) => p.result!.factionId)).toEqual(['base-1', 'base-4', 'base-5'])
    const colours = game.players.map((p) => p.result!.colourId)
    expect(colours[0]).toBe('green')
    expect(colours.slice(1).sort()).toEqual(['black', 'red'])
  })

  it('gives out colours at random when that is the setting', () => {
    const colourFor = (seed: number) => {
      const game = confirmAssignments(give(assigned(4, { colourMode: 'random' }), ['base-1', 'base-2', 'base-3', 'base-4']), catalogue, seeded(seed))
      expect(new Set(game.players.map((p) => p.result!.colourId)).size).toBe(4)
      return game.players[0]!.result!.colourId
    }
    expect(new Set([1, 2, 3, 4, 5, 6].map(colourFor)).size).toBeGreaterThan(1)
  })

  it('cannot be changed once confirmed', () => {
    const game = confirmAssignments(give(assigned(3), ['base-1', 'base-4', 'base-5']), catalogue, seeded())
    expect(failure(() => assignFaction(game, game.players[0]!.id, 'base-2', catalogue)).message).toBe(
      'The factions have been confirmed. Restart the draft to change them.',
    )
    expect(failure(() => confirmAssignments(game, catalogue, seeded())).message).toBe('The factions have already been confirmed.')
  })

  it('draws a random speaker when the draft starts, not when factions are confirmed', () => {
    const started = assigned(4, { speakerMode: 'random' })
    expect(started.speakerPlayerId).not.toBeNull()
    const game = confirmAssignments(give(started, ['base-1', 'base-2', 'base-3', 'base-4']), catalogue, seeded(9))
    expect(game.speakerPlayerId).toBe(started.speakerPlayerId)
  })

  it('frees a removed player’s faction before confirming, and does not finish the game', () => {
    let game = give(assigned(4), ['base-1', 'base-2', 'base-3'])
    game = removePlayer(game, game.players[0]!.id, catalogue, seeded())
    expect(game.stage).toBe('picking')
    expect(() => assignFaction(game, game.players[2]!.id, 'base-1', catalogue)).not.toThrow()
  })

  it('stays ready when a player is removed after confirming', () => {
    let game = confirmAssignments(give(assigned(4), ['base-1', 'base-2', 'base-3', 'base-4']), catalogue, seeded())
    game = removePlayer(game, game.players[0]!.id, catalogue, seeded())
    expect(game.stage).toBe('ready')
    expect(game.players.map((p) => p.seat)).toEqual([1, 2, 3])
  })

  it('reopens for a player added after confirming, and for that player alone', () => {
    const ready = confirmAssignments(give(assigned(3), ['base-1', 'base-4', 'base-5']), catalogue, seeded())
    let game = addPlayer(ready, 'Georgia', catalogue, seeded(3))
    expect(game.stage).toBe('picking')
    expect(game.players[3]!.result).toBeNull()
    expect(game.players.slice(0, 3)).toEqual(ready.players)
    expect(failure(() => assignFaction(game, game.players[0]!.id, 'base-2', catalogue)).message).toBe(
      'This player’s faction has been confirmed. Restart the draft to change it.',
    )
    expect(failure(() => assignFaction(game, game.players[3]!.id, 'base-1', catalogue)).message).toBe('Another player has that faction.')
    game = confirmAssignments(assignFaction(game, game.players[3]!.id, 'base-6', catalogue), catalogue, seeded(3))
    expect(game.stage).toBe('ready')
    expect(game.players.slice(0, 3).map((p) => p.result)).toEqual(ready.players.map((p) => p.result))
    const colours = game.players.map((p) => p.result!.colourId)
    expect(new Set(colours).size).toBe(4)
  })

  it('goes back to ready when the only unconfirmed player is removed', () => {
    const ready = confirmAssignments(give(assigned(3), ['base-1', 'base-4', 'base-5']), catalogue, seeded())
    const reopened = addPlayer(ready, 'Georgia', catalogue, seeded(3))
    expect(removePlayer(reopened, reopened.players[3]!.id, catalogue, seeded()).stage).toBe('ready')
  })

  it('keeps the faction when a player is replaced, and clears everything on a restart', () => {
    const game = give(assigned(3), ['base-1'])
    expect(replacePlayer(game, game.players[0]!.id, 'Thomas').players[0]!.result!.factionId).toBe('base-1')
    const restarted = restartDraft(game)
    expect(restarted.stage).toBe('setting_up')
    expect(restarted.players[0]!.result).toBeNull()
  })
})
