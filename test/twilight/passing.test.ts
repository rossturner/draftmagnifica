import { describe, expect, it } from 'vitest'
import { type Keep, passing, type Table, withForced } from '../../worker/twilight/passing.ts'

const three: Table = { players: ['a', 'b', 'c'], step: 1, hands: [['a1', 'a2', 'a3'], ['b1', 'b2', 'b3'], ['c1', 'c2', 'c3']], mayKeep: (kept) => kept.length < 3 }
const keep = (playerId: string, card: string): Keep => ({ playerId, card, madeBy: 'player' })
const kind = (card: string) => card[0]!
const kinds: Table = { ...three, step: -1, hands: [['x1', 'y1'], ['x2', 'y2'], ['x3', 'y3']], mayKeep: (kept, card) => !kept.some((k) => kind(k) === kind(card)) }

describe('passing hands', () => {
  it('passes a hand on as soon as its holder keeps a card, in the order hands arrive', () => {
    const now = passing(three, [keep('a', 'a1')])
    expect(now.handOf('a')).toBeNull()
    expect(now.handOf('b')).toEqual(['b1', 'b2', 'b3'])
    expect(now.choosing).toEqual(['b', 'c'])
    expect(passing(three, [keep('a', 'a1'), keep('b', 'b1')]).handOf('b')).toEqual(['a2', 'a3'])
  })

  it('keeps the last card for each player, so that everyone ends with three', () => {
    let keeps = withForced(three, [])
    while (!passing(three, keeps).finished) {
      const now = passing(three, keeps)
      const playerId = now.choosing.at(-1)!
      keeps = withForced(three, [...keeps, keep(playerId, now.handOf(playerId)![0]!)])
    }
    expect(three.players.map((id) => passing(three, keeps).keptBy(id).length)).toEqual([3, 3, 3])
    expect(keeps.filter((k) => k.madeBy === 'site')).toHaveLength(3)
  })

  it('passes a hand on untouched when its holder may keep none of it, and never strands a card', () => {
    let keeps = withForced(kinds, [])
    while (!passing(kinds, keeps).finished) {
      const now = passing(kinds, keeps)
      const playerId = now.choosing[0]!
      keeps = withForced(kinds, [...keeps, keep(playerId, now.handOf(playerId)!.find((c) => kinds.mayKeep(now.keptBy(playerId), c))!)])
    }
    expect(kinds.players.flatMap((id) => [...passing(kinds, keeps).keptBy(id)]).sort()).toEqual(['x1', 'x2', 'x3', 'y1', 'y2', 'y3'])
  })

  it('passes to the player before in the list when the step is backwards', () => {
    expect(passing(kinds, []).nextAfter('a')).toBe('c')
  })
})
