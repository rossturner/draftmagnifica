import { describe, expect, it } from 'vitest'
import { undoRecord } from '../../worker/play/actions.ts'
import { nextChooser, totals, turnOrder, votingOrder } from '../../worker/play/state.ts'
import { failure, organiser } from '../draft/support.ts'
import { act, chooseAll, next, seat, started, state } from './support.ts'

describe('working out the state of play', () => {
  it('chooses from the speaker clockwise and adds a trade good to each card nobody took', () => {
    const game = next(chooseAll(started()))
    const s = state(game)
    expect(s.holdings.map((h) => [h.card, h.holder])).toEqual([['leadership', seat(game, 3)], ['diplomacy', seat(game, 4)], ['politics', seat(game, 5)], ['construction', seat(game, 6)], ['trade', seat(game, 1)], ['warfare', seat(game, 2)]])
    expect(s.goods).toEqual({ technology: 1, imperial: 1 })
    expect(s.phase).toBe('action')
  })

  it('puts the Naalu Collective first, as 0, and follows the 0 token when it is given', () => {
    let game = next(chooseAll(started()))
    expect(turnOrder(game, state(game)).map((t) => [t.playerId, t.number])[0]).toEqual([seat(game, 1), 0])
    expect(state(game).acting).toBe(seat(game, 1))
    game = act(game, { kind: 'zero', playerId: seat(game, 6) })
    expect(turnOrder(game, state(game))[0]).toMatchObject({ playerId: seat(game, 6), number: 0 })
  })

  it('ends turns in order and skips players who passed', () => {
    let game = next(chooseAll(started()))
    game = act(game, { kind: 'endTurn', playerId: seat(game, 1) })
    expect(state(game).acting).toBe(seat(game, 3))
    game = act(game, { kind: 'pass', playerId: seat(game, 3) })
    for (const n of [4, 5, 6, 2]) game = act(game, { kind: 'endTurn', playerId: seat(game, n) })
    game = act(game, { kind: 'endTurn', playerId: seat(game, 1) })
    expect(state(game).acting).toBe(seat(game, 4))
  })

  it('skips the agenda phase until the custodians token is taken', () => {
    let game = next(next(next(chooseAll(started()))))
    expect(state(game)).toMatchObject({ round: 2, phase: 'strategy', holdings: [], passed: [] })
    game = act(game, { kind: 'points', source: 'custodians', players: [{ playerId: seat(game, 2), points: 1 }] })
    game = next(next(next(chooseAll(game))))
    expect(state(game)).toMatchObject({ round: 2, phase: 'agenda' })
    expect(state(next(game))).toMatchObject({ round: 3, phase: 'strategy' })
  })

  it('puts back strategy cards, passes and trade goods when going back', () => {
    const before = chooseAll(started())
    const game = act(next(before), { kind: 'previous', counter: before.playCounter + 1 })
    expect({ ...state(game), ended: [] }).toEqual({ ...state(before), ended: [] })
  })

  it('takes back exactly the last record', () => {
    const before = next(chooseAll(started()))
    const undone = undoRecord(act(before, { kind: 'pass', playerId: seat(before, 1) }), organiser, before.playCounter + 1)
    expect(state(undone)).toEqual(state(before))
    expect(undone.playCounter).toBe(before.playCounter + 2)
    expect(failure(() => undoRecord(undone, organiser, before.playCounter + 1)).code).toBe('conflict')
  })

  it('keeps a total the same when a secret objective becomes public', () => {
    const begun = started()
    const scorer = seat(begun, 2)
    let game = act(begun, { kind: 'secret', playerId: scorer, points: 1 })
    game = act(game, { kind: 'law', law: 'classified-document-leaks', secret: 'become-the-gatekeeper', scorer })
    expect(totals(game, state(game))[scorer]).toBe(1)
    expect(state(game).objectives).toEqual([{ id: 'become-the-gatekeeper', worth: 1, scoredBy: [scorer], secret: true }])
  })

  it('makes a leaked objective secret again when Classified Document Leaks is removed', () => {
    const begun = started()
    const scorer = seat(begun, 2)
    let game = act(begun, { kind: 'secret', playerId: scorer, points: 1 })
    game = act(game, { kind: 'law', law: 'classified-document-leaks', secret: 'become-the-gatekeeper', scorer })
    game = act(game, { kind: 'removeLaw', law: 'classified-document-leaks' })
    expect(state(game).objectives).toEqual([])
    expect(state(game).secrets[scorer]).toBe(1)
  })

  it('takes a law point away on discard only for Political Censure', () => {
    let pok = started()
    pok = act(pok, { kind: 'law', law: 'political-censure', playerId: seat(pok, 1) })
    pok = act(pok, { kind: 'discard', law: 'political-censure' })
    expect(totals(pok, state(pok))[seat(pok, 1)]).toBe(0)
    let base = started(6, [])
    base = act(base, { kind: 'law', law: 'shard-of-the-throne', playerId: seat(base, 1) })
    base = act(base, { kind: 'discard', law: 'shard-of-the-throne' })
    expect(totals(base, state(base))[seat(base, 1)]).toBe(1)
  })

  it('moves Support for the Throne when the same player gives it again, and lets Mutiny go below zero', () => {
    let game = started()
    const [a, b, c] = [seat(game, 1), seat(game, 2), seat(game, 3)]
    game = act(game, { kind: 'points', source: 'support', from: a, players: [{ playerId: b, points: 1 }] })
    game = act(game, { kind: 'points', source: 'support', from: a, players: [{ playerId: c, points: 1 }] })
    game = act(game, { kind: 'points', source: 'mutiny', players: [{ playerId: b, points: -1 }] })
    expect(totals(game, state(game))).toMatchObject({ [b]: -1, [c]: 1 })
  })

  it('keeps choosing in order while Checks and Balances gives cards away', () => {
    let game = act(started(), { kind: 'law', law: 'checks-and-balances' })
    game = act(game, { kind: 'choose', card: 'leadership', chooser: seat(game, 3), receiver: seat(game, 5) })
    expect(nextChooser(game, state(game))).toBe(seat(game, 4))
    expect(state(game).holdings[0]).toEqual({ card: 'leadership', chooser: seat(game, 3), holder: seat(game, 5) })
  })

  it('starts the voting order left of the speaker, with the Argent Flight first', () => {
    const game = started()
    expect(votingOrder(game, state(game))).toEqual([seat(game, 6), seat(game, 4), seat(game, 5), seat(game, 1), seat(game, 2), seat(game, 3)])
  })

  it('takes a law and the point it gave away when the law is removed', () => {
    let game = started(6, [])
    game = act(game, { kind: 'law', law: 'shard-of-the-throne', playerId: seat(game, 1) })
    game = act(game, { kind: 'removeLaw', law: 'shard-of-the-throne' })
    expect(totals(game, state(game))[seat(game, 1)]).toBe(0)
    expect(state(game).laws).toEqual([])
  })

  it('puts back the trade goods on a strategy card that is given back', () => {
    let game = next(next(next(chooseAll(started()))))
    expect(state(game).goods).toEqual({ technology: 1, imperial: 1 })
    const chooser = nextChooser(game, state(game))!
    game = act(game, { kind: 'choose', card: 'technology', chooser })
    expect(state(game).goods).toEqual({ imperial: 1 })
    game = act(game, { kind: 'giveBack', card: 'technology' })
    expect(state(game).goods).toEqual({ technology: 1, imperial: 1 })
  })
})
