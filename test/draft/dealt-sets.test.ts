import { describe, expect, it } from 'vitest'
import { addPlayer, removePlayer, startDraft, submitPick } from '../../worker/draft/game.ts'
import { maxPlayers, maxSetSize } from '../../worker/draft/limits.ts'
import type { Game } from '../../worker/draft/model.ts'
import { as, catalogue, failure, newGame, organiser, seeded } from './support.ts'

const dealt = (count: number, setSize = 2, expansionIds: string[] = [], seed = 1) =>
  startDraft(newGame(count, { method: 'dealt_sets', setSize, setsVisible: true, expansionIds }), catalogue, seeded(seed))

const pickFirst = (game: Game) =>
  game.players
    .filter((p) => !p.result)
    .reduce((g, p) => submitPick(g, as(p.id), p.id, p.dealt[0]!, [], catalogue, seeded()), game)

describe('dealt sets', () => {
  it('deals different factions to everyone, for every expansion and player count', () => {
    for (const expansions of [[], ['te'], ['pok'], ['pok', 'te'], ['pok', 'ds'], ['pok', 'te', 'ds']]) {
      for (let count = 3; count <= maxPlayers(expansions); count++) {
        const size = maxSetSize(expansions, count, catalogue)
        const all = dealt(count, size, expansions).players.flatMap((p) => p.dealt)
        expect(all).toHaveLength(size * count)
        expect(new Set(all).size).toBe(all.length)
      }
    }
  })

  it("takes picks only from the player's own set, and lets them change it", () => {
    let game = dealt(3)
    const [a, b] = game.players as [Game['players'][0], Game['players'][0]]
    expect(() => submitPick(game, as(a.id), a.id, b.dealt[0]!, [], catalogue, seeded())).toThrow('is not one this player was offered')
    game = submitPick(game, as(a.id), a.id, a.dealt[0]!, [], catalogue, seeded())
    game = submitPick(game, as(a.id), a.id, a.dealt[1]!, [], catalogue, seeded())
    expect(game.players[0]!.pick!.factionId).toBe(a.dealt[1])
    expect(() => submitPick(game, organiser, a.id, a.dealt[0]!, [], catalogue, seeded())).toThrow('already submitted')
  })

  it('finishes when everyone has picked', () => {
    const game = pickFirst(dealt(6))
    expect(game.stage).toBe('ready')
    expect(game.players.map((p) => p.result!.factionId)).toEqual(game.players.map((p) => p.dealt[0]))
    expect(new Set(game.players.map((p) => p.result!.colourId)).size).toBe(6)
  })

  it('deals a late player factions nobody holds', () => {
    const before = dealt(5)
    const game = addPlayer(before, 'Late', catalogue, seeded(4))
    const held = before.players.flatMap((p) => p.dealt)
    expect(game.players[5]!.dealt).toHaveLength(2)
    expect(game.players[5]!.dealt.some((f) => held.includes(f))).toBe(false)
  })

  it('gives a late player a smaller set when few are left, and none when all are offered', () => {
    expect(addPlayer(dealt(4, 4), 'Late', catalogue, seeded()).players[4]!.dealt).toHaveLength(1)
    expect(() => addPlayer(dealt(8, 3, ['pok', 'te'], 2), 'Late', catalogue, seeded())).not.toThrow()
    const full = dealt(4, 6, ['pok'])
    expect(() => addPlayer(full, 'Late', catalogue, seeded())).toThrow('Every faction has been offered to a player. Add this player once the others have chosen.')
  })

  it('lets a player join a finished game from the unpicked factions', () => {
    const ready = pickFirst(dealt(4, 6, ['pok']))
    const joined = addPlayer(ready, 'Late', catalogue, seeded())
    expect(joined.stage).toBe('picking')
    const taken = ready.players.map((p) => p.result!.factionId)
    expect(joined.players[4]!.dealt.some((f) => taken.includes(f))).toBe(false)
    const done = pickFirst(joined)
    expect(done.stage).toBe('ready')
    expect(done.players.slice(0, 4).map((p) => p.result)).toEqual(ready.players.map((p) => p.result))
  })

  it('finishes when the last player still to pick is removed', () => {
    let game = dealt(4)
    for (const p of game.players.slice(0, 3)) game = submitPick(game, as(p.id), p.id, p.dealt[0]!, [], catalogue, seeded())
    expect(removePlayer(game, game.players[3]!.id, catalogue, seeded()).stage).toBe('ready')
  })

  it.each(['players', 'faction', 'random'] as const)(
    'gives a player who joins after colours were given out a free colour and leaves the rest alone (%s)',
    (colourMode) => {
      const ready = pickFirst(
        startDraft(
          newGame(4, { method: 'dealt_sets', setSize: 2, setsVisible: true, colourMode }),
          catalogue,
          seeded(),
        ),
      )
      const reopened = addPlayer(ready, 'Late', catalogue, seeded(4))
      const late = reopened.players[4]!
      expect(failure(() => submitPick(reopened, as(late.id), late.id, late.dealt[0]!, ['purple'], catalogue, seeded()))).toEqual({
        code: 'invalid',
        message: 'Colours have already been assigned.',
      })
      const done = submitPick(reopened, as(late.id), late.id, late.dealt[0]!, [], catalogue, seeded())
      expect(done.players.slice(0, 4).map((p) => p.result)).toEqual(ready.players.map((p) => p.result))
      expect(new Set(done.players.map((p) => p.result!.colourId)).size).toBe(5)
    },
  )

  it('keeps the same player objects for players it did not change when a late player joins and picks', () => {
    const ready = pickFirst(dealt(4))
    const reopened = addPlayer(ready, 'Late', catalogue, seeded(4))
    const late = reopened.players[4]!
    const done = submitPick(reopened, as(late.id), late.id, late.dealt[0]!, [], catalogue, seeded())
    ready.players.forEach((p, i) => expect(done.players[i]).toBe(p))
  })
})
