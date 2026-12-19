import { describe, expect, it } from 'vitest'
import { addPlayer, assignFaction, startDraft, submitBan, submitPick, submitRanking } from '../../worker/draft/game.ts'
import type { Game } from '../../worker/draft/model.ts'
import { viewGame } from '../../worker/draft/view.ts'
import { as, catalogue, newGame, organiser, ranking, seeded, unshuffled } from './support.ts'

const others = (game: Game) => [
  viewGame(game, as(game.players[1]!.id), catalogue),
  viewGame(game, organiser, catalogue),
]

describe('viewGame', () => {
  it('shows the note to players and the organiser', () => {
    const game = { ...newGame(3), note: 'Doors at 10.' }
    for (const view of [viewGame(game, as(game.players[0]!.id), catalogue), viewGame(game, organiser, catalogue)]) {
      expect(view.note).toBe('Doors at 10.')
    }
  })

  it('hides a ban from everyone else until it is revealed', () => {
    let game = startDraft(newGame(3), catalogue, unshuffled)
    const a = game.players[0]!.id
    game = submitBan(game, as(a), a, 'base-7', catalogue, seeded())
    for (const view of others(game)) {
      expect(view.players[0]).toMatchObject({ submitted: true, ban: null })
      expect(JSON.stringify({ ...view, factionIds: [] })).not.toContain('base-7')
      expect(view.factionIds).toHaveLength(17)
    }
    expect(viewGame(game, as(a), catalogue).me!.ban).toEqual({ factionId: 'base-7' })
  })

  it('shows bans but hides rankings and colour choices during ranking', () => {
    let game = ranking(3, { colourMode: 'players' }, ['base-7'])
    const a = game.players[0]!.id
    const list = ['base-11', 'base-12', 'base-13']
    game = submitRanking(game, as(a), a, list, ['purple'], catalogue, seeded())
    for (const view of others(game)) {
      expect(view.players[0]).toMatchObject({ ban: { factionId: 'base-7' }, ranking: null, colourRanking: null, result: null })
      expect(JSON.stringify({ ...view, factionIds: [], colourIds: [] })).not.toMatch(/base-1[123]|purple/)
    }
    expect(viewGame(game, as(a), catalogue).me).toMatchObject({ ranking: list, colourRanking: ['purple'] })
  })

  it.each([true, false])('shows sets before picking only if allowed (%s), and never a pick', (setsVisible) => {
    let game = startDraft(newGame(3, { method: 'dealt_sets', setSize: 2, setsVisible }), catalogue, seeded())
    const a = game.players[0]!
    game = submitPick(game, as(a.id), a.id, a.dealt[1]!, [], catalogue, seeded())
    for (const view of others(game)) {
      expect(view.players[0]).toMatchObject({ submitted: true, set: setsVisible ? a.dealt : null, result: null })
      expect(view).not.toHaveProperty('players.0.pick')
      expect(view.me?.pick ?? null).toBeNull()
    }
  })

  it("keeps settled results public, and a late player's pick hidden, when a finished game reopens", () => {
    let game = startDraft(newGame(3, { method: 'dealt_sets', setSize: 2, setsVisible: false }), catalogue, seeded())
    for (const p of game.players) game = submitPick(game, as(p.id), p.id, p.dealt[0]!, [], catalogue, seeded())
    game = addPlayer(game, 'Late', catalogue, seeded(2))
    const view = viewGame(game, as(game.players[0]!.id), catalogue)
    expect(view.players.slice(0, 3).every((p) => p.result?.factionId)).toBe(true)
    expect(view.players[3]).toMatchObject({ set: null, result: null, submitted: false })
  })

  it('hides seats until the draft starts when they are random', () => {
    const game = newGame(3, { seatMode: 'random' })
    expect(viewGame(game, organiser, catalogue).players.map((p) => p.seat)).toEqual([null, null, null])
    expect(viewGame(startDraft(game, catalogue, seeded()), organiser, catalogue).players.map((p) => p.seat)).toEqual([1, 2, 3])
  })

  it('shows every ranking only once the game is ready', () => {
    const same = ['base-1', 'base-2', 'base-3', 'base-4']
    let game = ranking(5)
    for (const p of game.players) {
      game = submitRanking(game, as(p.id), p.id, same, [], catalogue, unshuffled)
    }
    expect(game.stage).toBe('leftover')
    const view = viewGame(game, as(game.players[1]!.id), catalogue)
    expect(view.players.every((p) => p.ranking === null)).toBe(true)
    expect(view.players[0]!.result).not.toBeNull()
    expect(view.me!.ranking).toEqual(same)

    const e = game.players[4]!.id
    const ready = submitPick(game, as(e), e, 'base-5', [], catalogue, seeded())
    expect(ready.stage).toBe('ready')
    expect(viewGame(ready, as(e), catalogue).players.every((p) => p.ranking !== null)).toBe(true)
  })

  it('keeps colour rankings hidden with the rankings when a finished game reopens', () => {
    let game = ranking(3, { colourMode: 'players' })
    for (const p of game.players) {
      game = submitRanking(game, as(p.id), p.id, ['base-1', 'base-2', 'base-3'], ['purple'], catalogue, unshuffled)
    }
    expect(game.stage).toBe('ready')
    game = addPlayer(game, 'Late', catalogue, seeded(2))
    expect(game.stage).toBe('leftover')
    for (const view of others(game)) {
      expect(view.players.every((p) => p.ranking === null && p.colourRanking === null)).toBe(true)
    }
  })

  it('shows each assigned faction to every player as soon as the organiser assigns it', () => {
    let game = startDraft(newGame(3, { method: 'assigned' }), catalogue, seeded())
    const [first, second] = game.players as [Game['players'][0], Game['players'][0]]
    const before = viewGame(game, as(second.id), catalogue)
    expect(before.factionIds).toHaveLength(17)
    expect(before.players.map((p) => [p.submitted, p.result])).toEqual([[false, null], [false, null], [false, null]])
    game = assignFaction(game, first.id, 'base-1', catalogue)
    const seen = viewGame(game, as(second.id), catalogue).players.find((p) => p.id === first.id)!
    expect(seen.submitted).toBe(true)
    expect(seen.submittedByOrganiser).toBe(true)
    expect(seen.result).toMatchObject({ factionId: 'base-1', colourId: null })
    expect(seen.set).toBeNull()
  })

  it('offers no factions to assign before the draft starts', () => {
    expect(viewGame(newGame(3, { method: 'assigned' }), organiser, catalogue).factionIds).toEqual([])
  })
})
