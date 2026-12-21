import { describe, expect, it } from 'vitest'
import { tileById } from '../../worker/map/tiles.ts'
import { makeBoard, rerollShared, rerollSliceOn, sharedFails, weakest } from '../../worker/milty/shared.ts'
import { newWork, tally } from '../../worker/milty/make.ts'
import { has, legendary, near, sliceFails } from '../../worker/milty/rules.ts'
import { fixedSpaces, usualRulesFor } from '../../worker/milty/styles.ts'
import { maxSlices, tieredTiles } from '../../worker/milty/tiers.ts'
import { sliceValue } from '../../worker/milty/value.ts'
import { seeded } from '../draft/fixtures.ts'
import type { GameError } from '../../worker/draft/model.ts'

const expansions = ['base', 'pok', 'te'] as const
const all = (board: { slices: string[][]; fixed: Record<string, string> }) => [...board.slices.flat(), ...Object.values(board.fixed)]
const anomaly = (id: string) => tileById.get(id)!.anom.length > 0
const planets = (slice: readonly string[]) => slice.reduce((n, id) => n + tileById.get(id)!.planets.length, 0)

function plainSlices(count: number, extra: string[] = []) {
  const tiered = tieredTiles(expansions)
  const plain = (id: string) => !has('alpha')(id) && !has('beta')(id) && !legendary(id) && !extra.includes(id)
  const reds = tiered.red.filter(plain)
  const blues = [...tiered.high, ...tiered.med, ...tiered.low].filter(plain)
  return Array.from({ length: count }, (_, i) => [reds[2 * i]!, blues[2 * i]!, reds[2 * i + 1]!, blues[2 * i + 1]!])
}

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

  it('counts the fixed systems towards the wormholes the slices must have', () => {
    const slices = plainSlices(7)
    slices[0]![1] = '26'
    const rules = { ...usualRulesFor.eq, minAlpha: 2, minBeta: 0, minLegendary: 0 }
    const board = rerollShared('eq', 6, { slices, fixed: {} }, expansions, rules, seeded(1))
    expect(board.slices).toEqual(slices)
    expect(all(board).filter(has('alpha')).length).toBeGreaterThanOrEqual(2)
  })

  it('counts every slice, not only those on the board, towards the most legendary planets', () => {
    const slices = plainSlices(7, ['65'])
    const weakest = slices.reduce((w, s, i) => (sliceValue(s, 'eq') < sliceValue(slices[w]!, 'eq') ? i : w), 0)
    slices[weakest]![1] = '65'
    const fixed = Object.fromEntries(fixedSpaces('eq', 6).map((key, i) => [key, i === 0 ? '66' : ['19', '20', '21', '22', '23'][i - 1]!]))
    expect(sharedFails('eq', 6, { slices, fixed }, { ...usualRulesFor.eq, minLegendary: 0, maxLegendary: 1 })).toContain('legendary')
  })

  it('redraws a slice without a legendary planet when the board has too few, and one with a legendary planet when it has too many', () => {
    const slices = plainSlices(7, ['65', '66'])
    slices[2]![1] = '65'
    slices[4]![1] = '66'
    const work = newWork()
    tally(work.set, ['legendary'])
    const few = { ...usualRulesFor.eq, minLegendary: 3, maxLegendary: 3 }
    const many = { ...usualRulesFor.eq, minLegendary: 0, maxLegendary: 1 }
    for (let seed = 1; seed <= 5; seed++) {
      expect([2, 4]).not.toContain(weakest(slices, few, work, seeded(seed)))
      expect([2, 4]).toContain(weakest(slices, many, work, seeded(seed)))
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
      expect(board.slices.every((s) => s.length === 3 && sliceFails(s, usualRulesFor.nucleus, 'nucleus').length === 0)).toBe(true)
      expect(Object.keys(board.fixed)).toHaveLength(12)
      expect(new Set(all(board)).size).toBe(all(board).length)
      expect(sharedFails('nucleus', 6, board, usualRulesFor.nucleus)).toEqual([])
    }
  })

  it('keeps two to five planets in a rerolled slice', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const board = makeBoard('nucleus', 6, 7, expansions, usualRulesFor.nucleus, seeded(seed))
      for (let again = 1; again <= 40; again++) {
        const slice = rerollSliceOn('nucleus', 6, board, again % 7, expansions, usualRulesFor.nucleus, seeded(again)).slices[again % 7]!
        expect(planets(slice)).toBeGreaterThanOrEqual(2)
        expect(planets(slice)).toBeLessThanOrEqual(5)
      }
    }
  })

  it('takes pasted slices as they are and still meets its own checks', () => {
    const pasted = plainSlices(7).map((s) => s.slice(0, 3))
    pasted[0] = ['41', '42', '43']
    const board = rerollShared('nucleus', 6, { slices: pasted, fixed: {} }, expansions, usualRulesFor.nucleus, seeded(2))
    expect(board.slices).toEqual(pasted)
    expect(sharedFails('nucleus', 6, board, usualRulesFor.nucleus)).toEqual([])
  })

  it('refuses more slices than the expansions allow', () => {
    expect(() => makeBoard('nucleus', 6, 40, expansions, usualRulesFor.nucleus, seeded(1))).toThrow(/at most/)
  })

  it('fills the 16 fixed spaces for 8 players', () => {
    const board = makeBoard('nucleus', 8, 8, expansions, usualRulesFor.nucleus, seeded(5))
    expect(Object.keys(board.fixed).sort()).toEqual(fixedSpaces('nucleus', 8).sort())
  })

  it('keeps the slices and at least two wormholes of each kind when the shared systems are rerolled', () => {
    const board = makeBoard('nucleus', 6, 7, expansions, usualRulesFor.nucleus, seeded(7))
    const count = (b: typeof board, kind: string) => all(b).filter(has(kind)).length
    for (let seed = 1; seed <= 10; seed++) {
      const after = rerollShared('nucleus', 6, board, expansions, usualRulesFor.nucleus, seeded(seed))
      expect(after.slices).toEqual(board.slices)
      expect(Object.keys(after.fixed).sort()).toEqual(fixedSpaces('nucleus', 6).sort())
      expect(count(after, 'alpha')).toBeGreaterThanOrEqual(2)
      expect(count(after, 'beta')).toBeGreaterThanOrEqual(2)
      expect(new Set(all(after)).size).toBe(all(after).length)
    }
  })
})

it('draws the most slices it allows for each style', () => {
  for (const [style, players, all] of [['eq', 6, ['pok', 'te']], ['nucleus', 6, ['pok', 'te', 'us']]] as const) {
    const most = maxSlices(all, style, players)
    for (let seed = 1; seed <= 4; seed++) expect(makeBoard(style, players, most, all, usualRulesFor[style], seeded(seed)).slices).toHaveLength(most)
  }
})

it('asks for fewer slices when the rules can be met for every player but not for the whole count', () => {
  const rules = { ...usualRulesFor.nucleus, minValue: 10 }
  expect(makeBoard('nucleus', 6, 6, ['pok', 'te'], rules, seeded(1)).slices).toHaveLength(6)
  const error = (() => { try { makeBoard('nucleus', 6, 12, ['pok', 'te'], rules, seeded(1)) } catch (e) { return e as GameError } })()
  expect(error).toMatchObject({ field: 'count', message: expect.stringMatching(/fewer slices/) })
})

it('names the rule, not the count, when the rules also fail for one slice per player', () => {
  const rules = { ...usualRulesFor.milty, maxValue: 7.3 }
  const error = (() => { try { makeBoard('milty', 6, 7, ['pok', 'te'], rules, seeded(2)) } catch (e) { return e as GameError } })()
  expect(error).toMatchObject({ field: 'rules', message: expect.stringMatching(/slice value range/) })
})

it('keeps the time spent within the budget when the rules cannot be met, and names a rule', () => {
  const impossible = { ...usualRulesFor.eq, minValue: 30, maxValue: 40 }
  expect(() => makeBoard('eq', 6, 7, expansions, impossible, seeded(1))).toThrow(/Loosen the rule/)
  expect(() => makeBoard('nucleus', 6, 7, expansions, { ...usualRulesFor.nucleus, minValue: 30, maxValue: 40 }, seeded(1))).toThrow(/Loosen the rule/)
})

it('gives up within the budget when no shared systems can be drawn for the slices', () => {
  expect(() => rerollShared('eq', 6, { slices: plainSlices(7), fixed: {} }, expansions, { ...usualRulesFor.eq, minAlpha: 20 }, seeded(1))).toThrow(/alpha wormholes/)
  const legendaries = plainSlices(7).map((s) => s.slice(0, 3))
  legendaries.slice(0, 5).forEach((slice, i) => { slice[1] = ['65', '66', '97', '98', '99'][i]! })
  expect(() => rerollShared('nucleus', 6, { slices: legendaries, fixed: {} }, expansions, usualRulesFor.nucleus, seeded(1))).toThrow(/could not be balanced/)
})
