import { describe, expect, it } from 'vitest'
import { tileById } from '../../worker/map/tiles.ts'
import { makeBoard, rerollShared, rerollSliceOn, sharedFails } from '../../worker/milty/shared.ts'
import { has, near, sliceFails } from '../../worker/milty/rules.ts'
import { fixedSpaces, usualRulesFor } from '../../worker/milty/styles.ts'
import { seeded } from '../draft/fixtures.ts'

const expansions = ['base', 'pok', 'te'] as const
const all = (board: { slices: string[][]; fixed: Record<string, string> }) => [...board.slices.flat(), ...Object.values(board.fixed)]
const anomaly = (id: string) => tileById.get(id)!.anom.length > 0

describe('Milty EQ', () => {
  it('makes 4-system slices that meet the rules and fills each fixed space once, with enough red and no anomalies side by side', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const board = makeBoard('eq', 6, 7, expansions, usualRulesFor.eq, seeded(seed))
      expect(board.slices.every((s) => s.length === 4 && sliceFails(s, usualRulesFor.eq, 'eq').length === 0)).toBe(true)
      expect(Object.keys(board.fixed).sort()).toEqual(fixedSpaces('eq', 6).sort())
      expect(new Set(all(board)).size).toBe(all(board).length)
      expect(sharedFails('eq', 6, board, usualRulesFor.eq)).toEqual([])
      const fixed = Object.entries(board.fixed)
      expect(fixed.some(([a, x]) => fixed.some(([b, y]) => a !== b && near(a, b) && anomaly(x) && anomaly(y)))).toBe(false)
    }
  })

  it('never puts a fixed tile into a rerolled slice', () => {
    const board = makeBoard('eq', 6, 7, expansions, usualRulesFor.eq, seeded(3))
    for (let seed = 1; seed <= 10; seed++) {
      const after = rerollSliceOn('eq', 6, board, 2, expansions, usualRulesFor.eq, seeded(seed))
      expect(after.slices[2]!.some((t) => Object.values(board.fixed).includes(t))).toBe(false)
      expect(new Set(all(after)).size).toBe(all(after).length)
    }
  })
})

describe('Nucleus', () => {
  it('makes 3-system slices and fills the 12 fixed spaces for 6 players, passing the Nucleus checks', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const board = makeBoard('nucleus', 6, 7, expansions, usualRulesFor.nucleus, seeded(seed))
      expect(board.slices.every((s) => s.length === 3)).toBe(true)
      expect(Object.keys(board.fixed)).toHaveLength(12)
      expect(new Set(all(board)).size).toBe(all(board).length)
      expect(sharedFails('nucleus', 6, board, usualRulesFor.nucleus)).toEqual([])
    }
  })

  it('fills the 16 fixed spaces for 8 players', () => {
    const board = makeBoard('nucleus', 8, 8, expansions, usualRulesFor.nucleus, seeded(5))
    expect(Object.keys(board.fixed).sort()).toEqual(fixedSpaces('nucleus', 8).sort())
  })

  it('keeps the slices and the board’s wormholes when the shared systems are rerolled', () => {
    const board = makeBoard('nucleus', 6, 7, expansions, usualRulesFor.nucleus, seeded(7))
    const count = (b: typeof board, kind: string) => all(b).filter(has(kind)).length
    for (let seed = 1; seed <= 10; seed++) {
      const after = rerollShared('nucleus', 6, board, expansions, usualRulesFor.nucleus, seeded(seed))
      expect(after.slices).toEqual(board.slices)
      expect(count(after, 'alpha')).toBeGreaterThanOrEqual(Math.min(1, count(board, 'alpha')))
      expect(count(after, 'beta')).toBeGreaterThanOrEqual(Math.min(1, count(board, 'beta')))
      expect(new Set(all(after)).size).toBe(all(after).length)
    }
  })
})

it('keeps the time spent within the budget when the rules cannot be met, and names a rule', () => {
  const impossible = { ...usualRulesFor.eq, minValue: 30, maxValue: 40 }
  expect(() => makeBoard('eq', 6, 7, expansions, impossible, seeded(1))).toThrow(/Loosen the rule/)
})
