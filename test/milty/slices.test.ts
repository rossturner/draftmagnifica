import { describe, expect, it } from 'vitest'
import { spaceKey } from '../../worker/map/spaces.ts'
import { tileById, tiles as allTiles } from '../../worker/map/tiles.ts'
import { maxSlices, tieredTiles } from '../../worker/milty/tiers.ts'
import { optimal, sliceMap, sliceReport, sliceValue, wedgeValue } from '../../worker/milty/value.ts'
import { inFull, isOpen, seatReports, usualWeights } from '../../worker/map/value.ts'
import { GameError } from '../../worker/draft/model.ts'
import { keepPassing, makeSlices, rerollSlice, resized } from '../../worker/milty/make.ts'
import { near, placementFails, safePath, setFails, sliceFails, usualRules } from '../../worker/milty/rules.ts'
import { readSlices, writeSlices } from '../../worker/milty/paste.ts'
import { seeded } from '../draft/fixtures.ts'
import { HOME_SLOTS, MILTY_LAYOUTS, miltyLayout, slotsOf } from '../../worker/milty/slots.ts'
import { fixedSpaces, sliceKeys, styleFits, styles, redsWanted } from '../../worker/milty/styles.ts'

describe('slots', () => {
  it('puts every system space of each Milty layout in exactly one seat slot', () => {
    for (const players of Object.keys(MILTY_LAYOUTS).map(Number)) {
      const systems = miltyLayout(players).spaces.filter((s) => s.kind === 'system').map(spaceKey).sort()
      const slotted = slotsOf(players).flat().sort()
      expect(slotted).toEqual(systems)
      expect(slotsOf(players)).toHaveLength(players)
    }
  })
})

describe('styles', () => {
  it('puts every system space of each layout in exactly one slice slot or fixed space, for every style that fits', () => {
    for (const style of styles) {
      for (const players of Object.keys(MILTY_LAYOUTS).map(Number).filter((p) => styleFits(style, p))) {
        const systems = miltyLayout(players).spaces.filter((s) => s.kind === 'system').map(spaceKey).sort()
        const covered = [...Array.from({ length: players }, (_, seat) => sliceKeys(style, players, seat)).flat(), ...fixedSpaces(style, players)].sort()
        expect(covered).toEqual(systems)
      }
    }
  })

  it('fixes only each seat’s slot 3 in Milty EQ and slots 3 and 4 in Nucleus for 6 players', () => {
    expect(fixedSpaces('milty', 6)).toEqual([])
    expect(fixedSpaces('eq', 6).sort()).toEqual(slotsOf(6).map((slots) => slots[3]!).sort())
    expect(fixedSpaces('nucleus', 6).sort()).toEqual(slotsOf(6).flatMap((slots) => [slots[3]!, slots[4]!]).sort())
    expect(fixedSpaces('nucleus', 8)).toHaveLength(16)
  })

  it('lets Nucleus be played only by 6 or 8 players', () => {
    expect([4, 5, 6, 7, 8].filter((p) => styleFits('nucleus', p))).toEqual([6, 8])
  })

  it('wants 11 red systems for every 30 system spaces', () => {
    expect(redsWanted(6)).toBe(11)
    expect(redsWanted(8)).toBe(14)
  })

  it('values an EQ slice as the same systems placed in slots 0, 1, 2 and 4 of seat 1', () => {
    const slice = ['26', '41', '69', '30']
    expect(sliceValue(slice, 'eq')).toBeCloseTo(sliceReport(slice, 'eq').value, 9)
    expect(sliceMap(slice, 'eq').tiles).toEqual(Object.fromEntries([0, 1, 2, 4].map((slot, i) => [slotsOf(6)[0]![slot]!, slice[i]!])))
  })

  it('checks an EQ slice’s placement with its last system on the way to Mecatol Rex', () => {
    const slice = ['41', '27', '28', '42']
    expect(placementFails(slice, usualRules, 'eq')).toEqual([])
    expect(placementFails(slice, usualRules)).toEqual(['anomalies'])
    expect(safePath(slice, 'eq')).toBe(false)
    expect(safePath(slice)).toBe(true)
  })

  it('values a Nucleus wedge as its systems count towards the seat in front of it', () => {
    const ring = slotsOf(6)[0]![4]!
    const [left, right] = slotsOf(6).map((slots) => slots[3]!).filter((key) => near(key, ring))
    const tiles = { [ring]: '26', [left!]: '27', [right!]: '28' }
    const seat = seatReports({ spaces: miltyLayout(6).spaces, tiles, homes: {} }, usualWeights, inFull).find((report) => report.seat === 0)!
    expect(wedgeValue('26', '27', '28')).toBeCloseTo(seat.value, 9)
  })

  it('allows as many slices as each style reliably draws, never more than the tiles and red systems allow', () => {
    expect((['milty', 'eq', 'nucleus'] as const).map((style) => maxSlices(['pok'], style, 6))).toEqual([9, 10, 13])
    expect(maxSlices(['pok', 'te'], 'eq', 6)).toBe(12)
    expect(maxSlices(['pok'], 'nucleus', 8)).toBe(12)
  })
})

describe('slice value', () => {
  it('equals the seat value of seat 1 with only that slice on the standard layout', () => {
    const chance = seeded(4)
    const tiered = tieredTiles(['pok', 'te', 'us'])
    const pick = (list: string[]) => list[chance.int(list.length)]!
    for (let i = 0; i < 40; i++) {
      const slice = [pick(tiered.high), pick(tiered.med), pick(tiered.low), pick(tiered.red), pick(tiered.red)]
      expect(sliceValue(slice)).toBeCloseTo(sliceReport(slice).value, 9)
    }
  })

  it('counts a planet with equal resources and influence as flex', () => {
    const equal = allTiles.find((t) => t.type === 'blue' && t.planets.length === 1 && t.planets[0]!.res === t.planets[0]!.inf)!
    expect(optimal([equal.id]).flex).toBe(equal.planets[0]!.res)
  })
})

const expansions = ['pok', 'te'] as const

describe('making slices', () => {
  it('makes slices that meet every usual rule, from distinct tiles, with two open systems next to home', () => {
    for (const seed of [1, 2, 3]) {
      const slices = makeSlices(7, expansions, usualRules, seeded(seed))
      expect(slices).toHaveLength(7)
      expect(new Set(slices.flat()).size).toBe(35)
      for (const slice of slices) {
        expect(sliceFails(slice, usualRules)).toEqual([])
        expect(HOME_SLOTS.filter((i) => isOpen(slice[i])).length).toBeGreaterThanOrEqual(2)
        expect(slice.filter((id) => tileById.get(id)!.type === 'red')).toHaveLength(2)
      }
      expect(setFails(slices, usualRules)).toEqual([])
    }
  })

  it('names the rule when no slices can meet it', () => {
    const error = (() => { try { makeSlices(6, expansions, { ...usualRules, minAlpha: 9 }, seeded()) } catch (e) { return e } })()
    expect(error).toBeInstanceOf(GameError)
    expect((error as GameError).message).toMatch(/alpha/i)
  })

  it('rerolls one slice and keeps the others', () => {
    const slices = makeSlices(7, expansions, usualRules, seeded(2))
    const after = rerollSlice(slices, 3, expansions, usualRules, seeded(9))
    expect(after.filter((_, i) => i !== 3)).toEqual(slices.filter((_, i) => i !== 3))
    expect(after[3]).not.toEqual(slices[3])
    expect(new Set(after.flat()).size).toBe(35)
  })

  it('keeps the slices that still pass when the rules change, and grows or shrinks the set', () => {
    const slices = makeSlices(7, expansions, usualRules, seeded(2))
    const stricter = { ...usualRules, minValue: [...slices].map((s) => sliceValue(s)).sort((a, b) => a - b)[2]! }
    const kept = keepPassing(slices, expansions, stricter, seeded(3))
    const passing = slices.filter((s) => sliceFails(s, stricter).length === 0)
    for (const slice of passing) expect(kept).toContainEqual(slice)
    expect(kept.every((s) => sliceFails(s, stricter).length === 0)).toBe(true)
    expect(resized(slices, 9, expansions, usualRules, seeded(4)).slice(0, 7)).toEqual(slices)
    expect(resized(slices, 5, expansions, usualRules, seeded(4))).toEqual(slices.slice(0, 5))
  })

  it('rerolls the slices that add least to a failing all-slice rule and keeps the ones that serve it', () => {
    const slices = makeSlices(7, expansions, usualRules, seeded(2))
    const alphas = (set: string[][]) => set.filter((s) => s.some((id) => tileById.get(id)!.worm.includes('alpha')))
    const stricter = { ...usualRules, minAlpha: alphas(slices).length + 1 }
    expect(setFails(slices, stricter)).toContain('alpha')
    const kept = keepPassing(slices, expansions, stricter, seeded(3))
    expect(setFails(kept, stricter)).toEqual([])
    for (const slice of alphas(slices)) expect(kept).toContainEqual(slice)
    expect(kept.filter((s) => slices.some((o) => o.join() === s.join())).length).toBeGreaterThan(3)
  })

  it('meets the usual rules for every seed with the smallest default sets', () => {
    const failures = (run: (seed: number) => unknown) => Array.from({ length: 100 }, (_, i) => i + 1).filter((seed) => { try { run(seed); return false } catch { return true } })
    expect(failures((seed) => makeSlices(5, expansions, usualRules, seeded(seed)))).toEqual([])
    expect(failures((seed) => makeSlices(6, ['pok'], usualRules, seeded(seed)))).toEqual([])
    expect(failures((seed) => rerollSlice(makeSlices(5, ['pok'], usualRules, seeded(seed)), seed % 5, ['pok'], usualRules, seeded(seed + 1000)))).toEqual([])
  })

  it('names the value rule when the value range is too tight to meet', () => {
    const named = Array.from({ length: 40 }, (_, i) => { try { makeSlices(6, expansions, { ...usualRules, minValue: 12, maxValue: 12.5 }, seeded(i + 1)); return null } catch (e) { return (e as Error).message } }).filter((m) => m !== null)
    expect(named.length).toBeGreaterThan(20)
    for (const message of named) expect(message).toMatch(/value/i)
  })

  it('refuses at once more slices than the expansions hold, and rules no set could meet', () => {
    expect(() => makeSlices(40, expansions, usualRules, seeded())).toThrow(/at most/i)
    expect(() => resized(makeSlices(7, expansions, usualRules, seeded(2)), 40, expansions, usualRules, seeded())).toThrow(/at most/i)
    expect(() => makeSlices(6, expansions, { ...usualRules, minBeta: 7 }, seeded())).toThrow(/beta/i)
  })

  it('stays well inside the processor time a request allows', () => {
    const time = (seed: number) => {
      const started = performance.now()
      makeSlices(9, expansions, usualRules, seeded(seed))
      return performance.now() - started
    }
    time(100)
    const runs = Array.from({ length: 15 }, (_, i) => time(i + 1)).sort((a, b) => a - b)
    expect(runs[7]).toBeLessThan(10)
  })

  it('gives up on an impossible rule within the processor time a request allows', () => {
    const impossible = { ...usualRules, minValue: 30, maxValue: 40 }
    expect(() => makeSlices(9, expansions, impossible, seeded(6))).toThrow(GameError)
    const started = performance.now()
    expect(() => makeSlices(9, expansions, impossible, seeded(7))).toThrow(GameError)
    expect(performance.now() - started).toBeLessThan(25)
  })
})

describe('pasted slices', () => {
  it('reads one slice per line in slot order, ignoring leading zeros and spaces', () => {
    expect(readSlices('26, 41, 069, 77, 30\n 64,43,27,67,59 \n', ['pok'])).toEqual({ slices: [['26', '41', '69', '77', '30'], ['64', '43', '27', '67', '59']] })
  })

  it('names the line of a bad slice', () => {
    expect(readSlices('26, 41, 69, 77, 30\n26, 43, 27, 67, 59', ['pok'])).toMatchObject({ line: 2 })
    expect(readSlices('26, 41, 69, 77', ['pok'])).toMatchObject({ line: 1 })
    expect(readSlices('26, 41, 69, 77, 18', ['pok'])).toMatchObject({ line: 1 })
    expect(readSlices('26, 41, 69, 77, 97', ['pok'])).toMatchObject({ line: 1 })
    expect(readSlices('26, 26, 69, 77, 30', ['pok'])).toMatchObject({ line: 1 })
  })

  it('writes slices back in the same form', () => {
    const slices = [['26', '41', '69', '77', '30']]
    expect(readSlices(writeSlices(slices), ['pok'])).toEqual({ slices })
  })
})
