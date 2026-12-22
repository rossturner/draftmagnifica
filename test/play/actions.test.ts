import { describe, expect, it } from 'vitest'
import { setMap, settleMap, turnOf } from '../../worker/draft/map.ts'
import { viewGame } from '../../worker/draft/view.ts'
import { boardBySlug } from '../../worker/map/boards.ts'
import { startingLink } from '../../worker/map/link.ts'
import { addPlayer, restartDraft, setSeats } from '../../worker/draft/game.ts'
import { type Action, recordAction, startPlay, undoRecord } from '../../worker/play/actions.ts'
import { playState } from '../../worker/play/state.ts'
import { as, catalogue, failure, organiser, seeded } from '../draft/support.ts'
import { act, chooseAll, next, readyToPlay, seat, stamp, started } from './support.ts'

describe('refusing what does not fit', () => {
  it('refuses points that name the same player twice', () => {
    const game = started()
    const players = [{ playerId: seat(game, 1), points: 1 }, { playerId: seat(game, 1), points: 1 }]
    expect(failure(() => act(game, { kind: 'points', source: 'seed-of-an-empire', players })).code).toBe('invalid')
  })

  it('has no tyrant or edict in a standard game', () => {
    const game = started()
    expect(failure(() => act(game, { kind: 'tyrant', playerId: seat(game, 1) })).code).toBe('invalid')
    expect(failure(() => act(game, { kind: 'edict', edict: 'bless' })).code).toBe('invalid')
  })

  it('refuses to end a turn that has already ended', () => {
    const game = next(chooseAll(started()))
    const ended = act(game, { kind: 'endTurn', playerId: seat(game, 1) })
    expect(failure(() => act(ended, { kind: 'endTurn', playerId: seat(game, 1) })).code).toBe('conflict')
  })

  it('refuses a phase change from a page that missed an undo and a new record', () => {
    const game = next(chooseAll(started()))
    const seen = game.playCounter
    let moved = recordAction(game, organiser, { kind: 'pass', playerId: seat(game, 1) }, stamp())
    moved = undoRecord(moved, organiser, moved.playCounter)
    moved = act(moved, { kind: 'pass', playerId: seat(game, 1) })
    expect(moved.records.length).toBe(game.records.length + 1)
    expect(failure(() => act(moved, { kind: 'next', counter: seen + 1 })).code).toBe('conflict')
  })

  it('does not record a repeated request twice', () => {
    const game = started()
    const once = { requestId: 'same', at: '2027-01-16T12:00:00.000Z' }
    const added = recordAction(game, organiser, { kind: 'points', source: 'imperial', players: [{ playerId: seat(game, 1), points: 1 }] }, once)
    expect(recordAction(added, organiser, { kind: 'points', source: 'imperial', players: [{ playerId: seat(game, 1), points: 1 }] }, once)).toBe(added)
  })

  it('takes a second Imperial point in a round as a duplicate and asks about other quick repeats', () => {
    let game = started()
    const imperial = { kind: 'points', source: 'imperial', players: [{ playerId: seat(game, 1), points: 1 }] } satisfies Action
    game = act(game, imperial)
    expect(failure(() => act(game, imperial)).code).toBe('conflict')
    const rider = { kind: 'points', source: 'imperial-rider', players: [{ playerId: seat(game, 2), points: 1 }] } satisfies Action
    game = act(game, rider, '2027-01-16T12:00:00.000Z')
    expect(failure(() => act(game, rider, '2027-01-16T12:01:00.000Z')).code).toBe('conflict')
    expect(act(game, { ...rider, again: true }, '2027-01-16T12:01:00.000Z').records).toHaveLength(game.records.length + 1)
    expect(act(game, rider, '2027-01-16T12:03:00.000Z').records).toHaveLength(game.records.length + 1)
  })

  it('refuses everything but undo once the game is finished', () => {
    const begun = started()
    const game = act(begun, { kind: 'finish', winner: seat(begun, 1), counter: begun.playCounter })
    expect(failure(() => act(game, { kind: 'speaker', playerId: seat(game, 1) })).code).toBe('conflict')
    expect(playState(undoRecord(game, organiser, game.playCounter))!.winner).toBeNull()
  })

  it('locks the players and seats in play, and clears the records on a restart', () => {
    const game = started()
    expect(failure(() => addPlayer(game, 'Georgia', catalogue, seeded())).code).toBe('conflict')
    expect(failure(() => setSeats(game, [...game.players].reverse().map((p) => p.id))).code).toBe('conflict')
    expect(playState(restartDraft(game))).toBeNull()
  })

  it('lets only the organiser start before the map is finished, and closes it', () => {
    const building = settleMap({ ...readyToPlay(), systemMode: 'players' }, seeded(3))
    expect(turnOf(building)).not.toBeNull()
    const input = { speakerPlayerId: null, victoryPoints: 10 }
    expect(failure(() => startPlay(building, as(building.players[0]!.id), input, stamp())).code).toBe('forbidden')
    expect(turnOf(startPlay(building, organiser, input, stamp()))).toBeNull()
  })

  it('refuses a second choice for a player while others have not chosen yet', () => {
    const game = started(4)
    const chosen = act(game, { kind: 'choose', card: 'leadership', chooser: seat(game, 3) })
    expect(failure(() => act(chosen, { kind: 'choose', card: 'diplomacy', chooser: seat(game, 3) })).code).toBe('conflict')
  })

  it('refuses to change or remove a public objective that came from Classified Document Leaks', () => {
    let game = started()
    game = act(game, { kind: 'secret', playerId: seat(game, 2), points: 1 })
    game = act(game, { kind: 'law', law: 'classified-document-leaks', secret: 'become-the-gatekeeper', scorer: seat(game, 2) })
    expect(failure(() => act(game, { kind: 'unreveal', objective: 'become-the-gatekeeper' })).code).toBe('invalid')
    expect(failure(() => act(game, { kind: 'change', from: 'become-the-gatekeeper', to: 'corner-the-market' })).code).toBe('invalid')
  })

  it('refuses a board layout of a different shape in play, and keeps edits to the same layout', () => {
    const game = started()
    expect(failure(() => setMap(game, { slug: '5-standard', link: null })).code).toBe('conflict')
    expect(failure(() => setMap(game, { slug: null, link: startingLink(boardBySlug.get('5-standard')!) })).code).toBe('conflict')
    const { link } = viewGame(game, organiser, catalogue).map
    expect(setMap(game, { slug: null, link, openedFrom: link }).records).toBe(game.records)
  })

  it('does not refuse a start that is repeated after a lost response', () => {
    const game = readyToPlay()
    const input = { speakerPlayerId: null, victoryPoints: 10 }
    const once = { requestId: 'start-once', at: '2027-01-16T12:00:00.000Z' }
    const begun = startPlay(game, organiser, input, once)
    expect(startPlay(begun, organiser, input, once)).toBe(begun)
  })
})
