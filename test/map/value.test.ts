import { expect, it } from 'vitest'
import type { Chance } from '../../worker/draft/model.ts'
import { boardBySlug, boards } from '../../worker/map/boards.ts'
import { bestSwap, deal, type DealOptions, usualRedShare } from '../../worker/map/deal.ts'
import { legendaryAbilities } from '../../worker/map/legendary.ts'
import type { GameMap } from '../../worker/map/spaces.ts'
import { tileById, tiles } from '../../worker/map/tiles.ts'
import { gapOf, type Ingredient, measure, problemsIn, seatReports, systemParts } from '../../worker/map/value.ts'

const seeded = (seed: number): Chance => {
  let state = seed
  return { int: (below) => Math.floor(((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296) * below), id: () => '' }
}
const none = new Set<never>()
const map = (slug: string, placed: Record<string, string> = {}): GameMap => ({ spaces: boardBySlug.get(slug)!.spaces, tiles: placed, homes: {} })
const options = (seats: number, change: Partial<DealOptions> = {}): DealOptions => ({ expansions: ['pok', 'te'], pairs: true, redShare: usualRedShare(seats), maxLegendary: null, ...change })
const problems = (m: GameMap) => problemsIn(m.tiles, measure(m).near)
const carrying = (m: GameMap, worm: string) => Object.values(m.tiles).filter((id) => tileById.get(id)!.worm.includes(worm)).length

it('has ability text for every legendary planet and no others', () => {
  const legendary = tiles.flatMap((t) => t.planets.filter((p) => p.leg).map((p) => p.name))
  expect(Object.keys(legendaryAbilities).sort()).toEqual([...legendary].sort())
})

it('uses straight apostrophes in the ability text', () => {
  const text = Object.values(legendaryAbilities).flatMap((a) => [a.name, a.text])
  expect(text.filter((s) => /[\u2018\u2019]/.test(s))).toEqual([])
})

it('values a system by its best spend and what else it holds', () => {
  const parts = (name: string) => systemParts(tiles.find((t) => t.planets.some((p) => p.name === name))!)
  expect(parts('New Albion')).toEqual({ spend: 4, tech: 0.5, legendary: 0, station: 0, scar: 0, path: 0 })
  expect(parts("Hope's End").legendary).toBe(2)
  expect(parts('Emelpar').legendary).toBe(3)
  expect(parts('Primor').legendary).toBe(1)
  expect(systemParts(tileById.get('46')!).spend).toBe(0)
})

it('counts a system for its nearest seat and splits one that is shared', () => {
  const reports = seatReports(map('6-standard', { '0,-2': '27', '1,-2': '65' }))
  const [first, second, third] = reports
  expect([first!.res, first!.inf, first!.planets]).toEqual([4 + 1, 2 + 0.5, 2.5])
  expect([second!.res, second!.planets, third!.planets]).toEqual([1, 0.5, 0])
  expect(first!.legendary).toEqual([{ name: 'Primor', shared: true }])
  expect(second!.legendary).toEqual([{ name: 'Primor', shared: true }])
})

it('scores each seat the same way in the report and in the balance', () => {
  const dealt = deal(map('6-standard'), none, options(6), seeded(4)).map
  for (const off of [none, new Set<Ingredient>(['tech'])]) {
    const reported = seatReports(dealt, off).map((r) => r.value)
    const balanced = measure(dealt).values(dealt.tiles, off)
    expect(reported).toHaveLength(balanced.length)
    reported.forEach((value, i) => expect(value).toBeCloseTo(balanced[i]!, 9))
  }
})

it('takes the way to Mecatol Rex into account', () => {
  const value = (placed: Record<string, string>) => seatReports(map('6-standard', placed))[0]!.parts.path
  expect(value({})).toBe(0)
  expect(value({ '0,-1': '43' })).toBe(-2)
  expect(value({ '0,-2': '42' })).toBe(-1)
  expect(value({ '1,-2': '43' })).toBe(0)
  expect(seatReports(map('7-standard'))[0]!.parts.path).toBe(-3)
})

it('leaves out an ingredient that is switched off', () => {
  const placed = { '0,-2': '27' }
  const value = (off: ReadonlySet<'tech'>) => seatReports(map('6-standard', placed), off)[0]!.value
  expect(value(none)).toBe(4.5)
  expect(value(new Set(['tech']))).toBe(4)
})

it('finds anomalies and matching wormholes that are adjacent', () => {
  expect(problems(map('6-standard', { '0,-1': '41', '0,-2': '43' }))).toEqual([{ kind: 'anomalies', between: ['0,-1', '0,-2'] }])
  expect(problems(map('6-standard', { '0,-1': '26', '0,-2': '39' })).map((p) => p.kind)).toEqual(['wormholes'])
  expect(problems(map('6-standard', { '0,-1': '26', '0,2': '39' }))).toEqual([])
})

it('fills every board without a tile twice or a placement problem', () => {
  for (const board of boards) {
    for (let seed = 1; seed <= 4; seed++) {
      const dealt = deal(map(board.slug), none, options(board.seats), seeded(seed))
      const used = Object.values(dealt.map.tiles)
      expect([board.slug, dealt.short, new Set(used).size]).toEqual([board.slug, 0, board.spaces.filter((s) => s.kind === 'system').length])
      expect(problems(dealt.map), `${board.slug} ${seed}`).toEqual([])
    }
  }
})

it('keeps the tiles it is told to keep', () => {
  const placed = { '0,-1': '27', '0,-2': '39' }
  const dealt = deal(map('6-standard', placed), new Set(['0,-1', '1,-1']), options(6), seeded(5))
  expect(dealt.map.tiles['0,-1']).toBe('27')
  expect(Object.keys(dealt.map.tiles).length).toBe(30)
  expect(new Set(Object.values(dealt.map.tiles)).size).toBe(30)
})

it('counts kept tiles towards the red share, the legendary limit and the pairs', () => {
  const placed = { '0,-1': '41', '0,-2': '65', '1,-2': '26' }
  const kept = new Set(Object.keys(placed))
  const reds = (m: GameMap) => Object.values(m.tiles).filter((id) => tileById.get(id)!.type === 'red').length
  const legendaries = (m: GameMap) => Object.values(m.tiles).filter((id) => tileById.get(id)!.planets.some((p) => p.leg)).length
  expect(reds(deal(map('6-standard', placed), kept, options(6, { expansions: [], redShare: 0.3 }), seeded(6)).map)).toBe(9)
  expect(legendaries(deal(map('6-standard', placed), kept, options(6, { maxLegendary: 1 }), seeded(6)).map)).toBe(1)
  const carried = Array.from({ length: 150 }, (_, i) => carrying(deal(map('6-standard', placed), kept, options(6, { expansions: ['te'] }), seeded(i + 1)).map, 'alpha'))
  expect(carried).toContain(2)
})

it('never deals a lone alpha or beta wormhole when pairs are on', () => {
  for (const [slug, seats, expansions] of [['5-standard', 5, []], ['6-standard', 6, []], ['8-standard', 8, ['pok']]] as const) {
    for (let seed = 1; seed <= 150; seed++) {
      const dealt = deal(map(slug), none, options(seats, { expansions }), seeded(seed))
      const lone = ['alpha', 'beta'].some((worm) => carrying(dealt.map, worm) === 1)
      expect([slug, seed, dealt.short, lone]).toEqual([slug, seed, 0, false])
    }
  }
})

it('leaves no problem on the 5-hyperlanes board with the other expansions', () => {
  for (const expansions of [['te', 'us'], ['pok', 'te', 'us']] as const) {
    for (let seed = 800; seed < 950; seed++) {
      const dealt = deal(map('5-hyperlanes'), none, options(5, { expansions }), seeded(seed))
      expect([expansions.join(), seed, problems(dealt.map)]).toEqual([expansions.join(), seed, []])
    }
  }
})

it('places the rest without new problems when kept tiles already clash', () => {
  const placed = { '0,-1': '41', '0,-2': '43' }
  for (let seed = 1; seed <= 20; seed++) {
    const dealt = deal(map('6-standard', placed), new Set(['0,-1', '0,-2']), options(6), seeded(seed))
    expect([seed, dealt.short, problems(dealt.map)]).toEqual([seed, 0, [{ kind: 'anomalies', between: ['0,-1', '0,-2'] }]])
  }
})

it('deals alpha and beta wormholes in pairs only when asked', () => {
  const carriers = (pairs: boolean, seed: number) => {
    const used = Object.values(deal(map('4-hyperlanes'), none, options(4, { pairs }), seeded(seed)).map.tiles).map((id) => tileById.get(id)!)
    return ['alpha', 'beta'].map((worm) => used.filter((t) => t.worm.includes(worm)).length)
  }
  const seeds = Array.from({ length: 60 }, (_, i) => i + 1)
  expect(seeds.flatMap((seed) => carriers(true, seed)).includes(1)).toBe(false)
  expect(seeds.flatMap((seed) => carriers(false, seed)).includes(1)).toBe(true)
})

it('follows the share of red tiles, the limit on legendary planets and the chosen expansions', () => {
  const used = Object.values(deal(map('6-standard'), none, options(6, { expansions: [], redShare: 0.2, pairs: false }), seeded(2)).map.tiles).map((id) => tileById.get(id)!)
  expect(used.filter((t) => t.type === 'red').length).toBe(10)
  expect(used.every((t) => t.expansion === 'base')).toBe(true)
  const few = Object.values(deal(map('8-standard'), none, options(8, { maxLegendary: 1 }), seeded(2)).map.tiles).map((id) => tileById.get(id)!)
  expect(few.filter((t) => t.planets.some((p) => p.leg)).length).toBeLessThanOrEqual(1)
})

it('uses the other colour when one runs out and says how many spaces are left', () => {
  expect(deal(map('9-six-each'), none, options(9, { expansions: ['pok'] }), seeded(1)).short).toBe(0)
  const small = deal(map('9-six-each'), none, options(9, { expansions: [] }), seeded(1))
  expect([small.short, Object.keys(small.map.tiles).length]).toEqual([22, 32])
})

it('brings the seats closer with every swap and stops', () => {
  for (const slug of ['3-standard', '6-standard', '8-hyperlanes']) {
    let now = deal(map(slug), none, options(Number(slug[0])), seeded(9)).map
    const { values } = measure(now)
    const before = Object.values(now.tiles).sort()
    let gap = gapOf(values(now.tiles, none))
    for (let next = bestSwap(now, none, none); next; next = bestSwap(now, none, none)) {
      const closer = gapOf(values(next.tiles, none))
      expect(closer).toBeLessThanOrEqual(gap + 1e-9)
      gap = closer
      now = next
    }
    expect(gap, slug).toBeLessThanOrEqual(1)
    expect(Object.values(now.tiles).sort()).toEqual(before)
    expect(problems(now)).toEqual([])
  }
})

it('balances with an ingredient switched off by the gap measured without it', () => {
  const off: ReadonlySet<Ingredient> = new Set(['tech'])
  for (const slug of ['6-standard', '8-hyperlanes']) {
    let now = deal(map(slug), none, options(Number(slug[0])), seeded(7)).map
    let gap = gapOf(measure(now).values(now.tiles, off))
    let swaps = 0
    for (let next = bestSwap(now, none, off); next; next = bestSwap(now, none, off)) {
      const closer = gapOf(measure(next).values(next.tiles, off))
      expect(closer, slug).toBeLessThanOrEqual(gap + 1e-9)
      gap = closer
      now = next
      swaps++
    }
    expect(swaps, slug).toBeGreaterThan(0)
  }
})

it('never moves a locked tile', () => {
  const start = deal(map('6-standard'), none, options(6), seeded(3)).map
  const locked = new Set(Object.keys(start.tiles).slice(0, 12))
  let now = start
  let swaps = 0
  for (let next = bestSwap(now, locked, none); next; next = bestSwap(now, locked, none)) {
    now = next
    swaps++
  }
  expect(swaps).toBeGreaterThan(0)
  for (const key of locked) expect(now.tiles[key]).toBe(start.tiles[key])
})

it('keeps the usual share of red tiles exactly while wormholes are paired', () => {
  for (const [slug, seats] of [['6-standard', 6], ['5-standard', 5]] as const) {
    const open = map(slug).spaces.filter((s) => s.kind === 'system').length
    for (let seed = 1; seed <= 150; seed++) {
      const used = Object.values(deal(map(slug), none, options(seats, { expansions: [] }), seeded(seed)).map.tiles).map((id) => tileById.get(id)!)
      expect([slug, seed, used.filter((t) => t.type === 'red').length]).toEqual([slug, seed, Math.round(open * usualRedShare(seats))])
    }
  }
})
