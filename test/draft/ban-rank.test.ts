import { describe, expect, it } from 'vitest'
import {
  addPlayer,
  leftoverFactions,
  leftoverTurn,
  removePlayer,
  replacePlayer,
  resetLink,
  restartDraft,
  setSeats,
  setSpeaker,
  startDraft,
  submitBan,
  submitPick,
  submitRanking,
  updateSettings,
} from '../../worker/draft/game.ts'
import { as, catalogue, factionOf, failure, newGame, organiser, rankAll, ranking, seeded, settings, unshuffled } from './support.ts'

const same = ['base-1', 'base-2', 'base-3', 'base-4']
const apart = (n: number) => Array.from({ length: n }, (_, i) => [0, 1, 2, 3].map((k) => `base-${((i + k) % 17) + 1}`))

describe('ban and rank', () => {
  it('moves to ranking once everyone has banned or declined', () => {
    let game = startDraft(newGame(3), catalogue, unshuffled)
    const [a, b, c] = game.players.map((p) => p.id) as [string, string, string]
    game = submitBan(game, as(a), a, 'base-1', catalogue, seeded())
    game = submitBan(game, as(b), b, 'base-1', catalogue, seeded(2))
    expect(game.stage).toBe('banning')
    game = submitBan(game, as(c), c, null, catalogue, seeded(3))
    expect(game.stage).toBe('ranking')
    expect(() => submitRanking(game, as(a), a, ['base-1', 'base-2', 'base-3'], [], catalogue, seeded())).toThrow(
      'That faction is not available.',
    )
  })

  it('lets a player change a choice until the stage closes', () => {
    let game = startDraft(newGame(3), catalogue, unshuffled)
    const a = game.players[0]!.id
    game = submitBan(game, as(a), a, 'base-1', catalogue, seeded())
    game = submitBan(game, as(a), a, null, catalogue, seeded())
    expect(game.players[0]!.ban!.factionId).toBeNull()
  })

  it('lets the organiser submit only for a player who has not', () => {
    let game = startDraft(newGame(3), catalogue, unshuffled)
    const a = game.players[0]!.id
    game = submitBan(game, organiser, a, null, catalogue, seeded())
    expect(game.players[0]!.ban!.byOrganiser).toBe(true)
    expect(() => submitBan(game, organiser, a, 'base-1', catalogue, seeded())).toThrow('already submitted')
    game = submitBan(game, as(a), a, 'base-2', catalogue, seeded())
    expect(game.players[0]!.ban).toMatchObject({ factionId: 'base-2', byOrganiser: false })
  })

  it("rejects another player's submission and a late one", () => {
    const game = startDraft(newGame(3), catalogue, unshuffled)
    const [a, b] = game.players.map((p) => p.id) as [string, string]
    expect(() => submitBan(game, as(a), b, null, catalogue, seeded())).toThrow('your own')
    expect(() => submitBan(ranking(3), as(a), a, null, catalogue, seeded())).toThrow(/moved on|no longer/)
  })

  it('checks rankings', () => {
    const game = ranking(4)
    const a = game.players[0]!.id
    const rank = (list: string[]) => () => submitRanking(game, as(a), a, list, [], catalogue, seeded())
    expect(rank(same.slice(0, 3))).toThrow('Rank at least 4 factions.')
    expect(rank(['base-1', 'base-1', 'base-2', 'base-3'])).toThrow('only once')
    expect(rank(['pok-1', 'base-1', 'base-2', 'base-3'])).toThrow('is not available')
    expect(rank([...same, 'base-5', 'base-6'])).not.toThrow()
  })

  it('finishes with different factions and colours', () => {
    const game = rankAll(ranking(6), apart(6))
    expect(game.stage).toBe('ready')
    expect(new Set(factionOf(game)).size).toBe(6)
    expect(new Set(game.players.map((p) => p.result!.colourId)).size).toBe(6)
  })

  it('asks players who missed out to pick in priority order', () => {
    let game = rankAll(ranking(6), Array(6).fill(same))
    expect(game.stage).toBe('leftover')
    expect(factionOf(game)).toEqual([...same, null, null])
    const [, , , , e, f] = game.players.map((p) => p.id) as string[]
    expect(leftoverTurn(game)!.id).toBe(e)
    expect(() => submitPick(game, as(f!), f!, 'base-5', [], catalogue, seeded())).toThrow('turn')
    expect(() => submitPick(game, as(e!), e!, 'base-1', [], catalogue, seeded())).toThrow('is not available')
    game = submitPick(game, as(e!), e!, 'base-5', [], catalogue, seeded())
    expect(() => submitPick(game, as(e!), e!, 'base-6', [], catalogue, seeded())).toThrow('turn')
    game = submitPick(game, organiser, f!, 'base-6', [], catalogue, seeded())
    expect(game.stage).toBe('ready')
    expect(game.players[5]!.result).toMatchObject({ factionId: 'base-6', byOrganiser: true, rankReceived: null })
  })

  it('sets the speaker as the settings say', () => {
    const last = (bans: string[]) => rankAll(ranking(3, { speakerMode: 'draft' }, bans), apart(3).map((l) => l.slice(0, 3)))
    expect(last([]).speakerPlayerId).toBe(last([]).players[2]!.id)
    expect(last(['base-17']).speakerPlayerId).toBe(last([]).players[2]!.id)
    expect(startDraft(newGame(3, { speakerMode: 'random' }), catalogue, seeded()).speakerPlayerId).not.toBeNull()
    expect(startDraft(newGame(3), catalogue, seeded()).speakerPlayerId).toBeNull()
    const chosen = newGame(3, { speakerMode: 'organiser' })
    expect(setSpeaker(chosen, chosen.players[1]!.id).speakerPlayerId).toBe(chosen.players[1]!.id)
    expect(() => setSpeaker(newGame(3), 'x')).toThrow('does not choose')
  })

  it('draws random seats when the draft starts and keeps seats numbered from 1', () => {
    const game = startDraft(newGame(6, { seatMode: 'random' }), catalogue, seeded(9))
    expect(game.players.map((p) => p.seat).sort()).toEqual([1, 2, 3, 4, 5, 6])
    expect(game.players.map((p) => p.seat)).not.toEqual([1, 2, 3, 4, 5, 6])
    const reversed = setSeats(game, game.players.map((p) => p.id).reverse())
    expect(reversed.players.map((p) => p.seat)).toEqual([6, 5, 4, 3, 2, 1])
    expect(() => setSeats(game, [game.players[0]!.id])).toThrow('have changed')
  })

  it('locks settings once started and clears everything on restart', () => {
    const ready = rankAll(ranking(4, {}, ['base-9']), apart(4))
    expect(() => updateSettings(ready, settings, catalogue, seeded())).toThrow('already started')
    const game = resetLink(ready, ready.players[1]!.id)
    const again = restartDraft(game)
    expect(again.stage).toBe('setting_up')
    expect(again.players.every((p) => !p.ban && !p.ranking && !p.result)).toBe(true)
    expect(again.players.map((p) => p.linkVersion)).toEqual([1, 2, 1, 1])
  })
})

describe('changing players during ban and rank', () => {
  it('closes banning when the last player to submit is removed, and drops their ban', () => {
    let game = startDraft(newGame(4), catalogue, unshuffled)
    for (const p of game.players.slice(0, 3)) game = submitBan(game, as(p.id), p.id, null, catalogue, seeded())
    game = removePlayer(game, game.players[3]!.id, catalogue, seeded())
    expect(game.stage).toBe('ranking')
    expect(game.removedPlayersBans).toEqual([])
  })

  it('keeps a revealed ban after its player is removed, and closes up the seats', () => {
    const game = ranking(5, {}, ['base-1'])
    const after = removePlayer(game, game.players[0]!.id, catalogue, seeded())
    expect(after.removedPlayersBans.map((b) => b.factionId)).toEqual(['base-1'])
    expect(after.players.map((p) => p.seat)).toEqual([1, 2, 3, 4])
    expect(leftoverFactions(after, catalogue)).not.toContain('base-1')
  })

  it('never goes below three players or above the limit', () => {
    const three = ranking(3)
    expect(() => removePlayer(three, three.players[0]!.id, catalogue, seeded())).toThrow('at least 3')
    expect(() => addPlayer(ranking(6), 'Late', catalogue, seeded())).toThrow('up to 6')
  })

  it('puts a player who joins during ranking last in priority', () => {
    let game = addPlayer(ranking(3, {}, ['base-9']), 'Late', catalogue, seeded(7))
    game = rankAll(game, Array(4).fill(same))
    expect(game.players.map((p) => p.result!.priorityPosition)).toEqual([3, 1, 2, 4])
  })

  it('lets a player who joins a finished game pick, without changing anyone else', () => {
    const ready = rankAll(ranking(4), apart(4))
    let game = addPlayer(ready, 'Late', catalogue, seeded(7))
    expect(game.stage).toBe('leftover')
    const late = game.players[4]!.id
    game = submitPick(game, as(late), late, 'base-17', [], catalogue, seeded())
    expect(game.stage).toBe('ready')
    expect(game.players.slice(0, 4).map((p) => p.result)).toEqual(ready.players.map((p) => p.result))
    expect(new Set(game.players.map((p) => p.result!.colourId)).size).toBe(5)
  })

  it('gives the speaker token to the player who got their lowest choice', () => {
    const game = rankAll(ranking(4, { speakerMode: 'draft' }, ['base-17']), [same, same, same, same])
    expect(game.players.map((p) => p.result!.rankReceived)).toEqual([4, 1, 2, 3])
    expect(game.speakerPlayerId).toBe(game.players[0]!.id)
  })

  it('counts a player left without a faction as the lowest choice of all', () => {
    const game = rankAll(ranking(5, { speakerMode: 'draft' }, ['base-17']), [same, same, same, same, same])
    expect(game.stage).toBe('leftover')
    expect(leftoverTurn(game)!.id).toBe(game.players[0]!.id)
    expect(game.speakerPlayerId).toBe(game.players[0]!.id)
  })

  it('settles a tie for the lowest choice by who was latest in the draw', () => {
    const game = rankAll(ranking(4, { speakerMode: 'draft' }, ['base-17']), apart(4))
    expect(game.players.map((p) => p.result!.rankReceived)).toEqual([1, 1, 1, 1])
    expect(game.speakerPlayerId).toBe(game.players[3]!.id)
  })

  it('works the speaker out afresh when the draft is restarted', () => {
    const ready = rankAll(ranking(4, { speakerMode: 'draft' }, ['base-17']), [same, same, same, same])
    const restarted = restartDraft(ready)
    expect(restarted.speakerPlayerId).toBeNull()
    let again = startDraft(restarted, catalogue, unshuffled)
    for (const p of again.players) again = submitBan(again, as(p.id), p.id, null, catalogue, seeded())
    again = rankAll(again, [same, same, same, same])
    expect(again.speakerPlayerId).toBe(again.players[3]!.id)
  })

  it('leaves the speaker token where it is when a player joins late', () => {
    const ready = rankAll(ranking(4, { speakerMode: 'draft' }), apart(4))
    const joined = addPlayer(ready, 'Late', catalogue, seeded(9))
    expect(joined.stage).toBe('leftover')
    expect(joined.speakerPlayerId).toBe(ready.speakerPlayerId)
  })

  it('passes over a late joiner when the speaker is removed', () => {
    const ready = rankAll(ranking(4, { speakerMode: 'draft' }, ['base-17']), [same, same, same, same])
    const joined = addPlayer(ready, 'Late', catalogue, seeded(9))
    const after = removePlayer(joined, joined.speakerPlayerId!, catalogue, seeded())
    expect(after.players.find((p) => p.id === after.speakerPlayerId)!.result!.rankReceived).toBe(3)
  })

  it("frees a removed player's faction and passes the speaker token on", () => {
    const ready = rankAll(ranking(4, { speakerMode: 'draft' }), apart(4))
    const speaker = ready.players.find((p) => p.id === ready.speakerPlayerId)!
    const after = removePlayer(ready, speaker.id, catalogue, seeded())
    expect(after.stage).toBe('ready')
    expect(leftoverFactions(after, catalogue)).toContain(speaker.result!.factionId)
    expect(after.players.find((p) => p.id === after.speakerPlayerId)!.result!.drawPosition).toBe(3)
  })

  it('cancels the old link and keeps choices when a player is replaced', () => {
    const game = ranking(3, {}, ['base-1'])
    const after = replacePlayer(game, game.players[0]!.id, 'Stand-in')
    expect(after.players[0]).toMatchObject({ name: 'Stand-in', linkVersion: 2, ban: { factionId: 'base-1' } })
  })

  it('keeps the same player objects for players it did not change', () => {
    const game = ranking(5)
    const after = removePlayer(game, game.players[3]!.id, catalogue, seeded())
    expect(after.players.slice(0, 3).every((p, i) => p === game.players[i])).toBe(true)
    expect(after.players[3]).not.toBe(game.players[4])

    const swapped = setSeats(game, [1, 0, 2, 3, 4].map((i) => game.players[i]!.id))
    expect(swapped.players.slice(2).every((p, i) => p === game.players[i + 2])).toBe(true)
  })

  it('does not let a leftover pick carry colour choices', () => {
    const game = rankAll(ranking(6, { colourMode: 'players' }), Array(6).fill(same))
    const e = leftoverTurn(game)!.id
    expect(failure(() => submitPick(game, as(e), e, 'base-5', ['purple'], catalogue, seeded()))).toEqual({
      code: 'invalid',
      message: 'Colours cannot be chosen at this point.',
    })
  })
})
