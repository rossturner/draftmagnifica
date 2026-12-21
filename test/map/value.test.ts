import { expect, it } from 'vitest'
import type { Chance } from '../../worker/draft/model.ts'
import { boardBySlug, boards } from '../../worker/map/boards.ts'
import { balance, deal, type DealOptions, usualRedShare } from '../../worker/map/deal.ts'
import { legendaryAbilities } from '../../worker/map/legendary.ts'
import { type GameMap, spaceKey } from '../../worker/map/spaces.ts'
import { tileById, tiles } from '../../worker/map/tiles.ts'
import { gapOf, limitsBroken, measure, problemsIn, seatReports, systemParts, usualWeights, type Weights } from '../../worker/map/value.ts'

const seeded = (seed: number): Chance => {
  let state = seed
  return { int: (below) => Math.floor(((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296) * below), id: () => '' }
}
const none = new Set<never>()
const map = (slug: string, placed: Record<string, string> = {}): GameMap => ({ spaces: boardBySlug.get(slug)!.spaces, tiles: placed, homes: {} })
const options = (seats: number, change: Partial<DealOptions> = {}): DealOptions => ({ expansions: ['pok', 'te'], pairs: true, redShare: usualRedShare(seats), minAlpha: 0, minBeta: 0, minLegendary: 0, maxLegendary: null, ...change })
const noTech: Weights = { ...usualWeights, tech: 0 }
const problems = (m: GameMap) => problemsIn(m.tiles, measure(m))
const carrying = (m: GameMap, worm: string) => Object.values(m.tiles).filter((id) => tileById.get(id)!.worm.includes(worm)).length

it('counts a home system when two anomalies are adjacent', () => {
  const layout = map('6-standard')
  const home = layout.spaces.find((s) => s.kind === 'home' && s.seat === 0)!
  const beside = measure(layout).near.get(spaceKey(home))!.find((key) => key !== '0,0')!
  const placed = { ...layout, tiles: { [beside]: '44' }, homes: { 0: '56' } }
  expect(problems(placed).filter((p) => p.kind === 'anomalies')).toHaveLength(1)
  expect(problems({ ...placed, homes: { 0: '1' } }).filter((p) => p.kind === 'anomalies')).toEqual([])
})

it('has ability text for every legendary planet and no others', () => {
  const legendary = tiles.flatMap((t) => t.planets.filter((p) => p.leg).map((p) => p.name))
  expect(Object.keys(legendaryAbilities).sort()).toEqual([...legendary].sort())
})

it('values a system by its best spend and what else it holds', () => {
  const parts = (id: string) => systemParts(tileById.get(id)!)
  const nothing = { res: 0, inf: 0, planets: 0, tech: 0, legendary: 0, station: 0, anomalies: 0, wormholes: 0, path: 0 }
  expect(parts('27')).toEqual({ ...nothing, res: 0.8 * 3 + 0.5, inf: 0.7, planets: 1, tech: 0.5 })
  expect(parts('26')).toEqual({ ...nothing, res: 0.8 * 3, inf: 0.2, planets: 0.5 })
  expect(parts('24')).toEqual({ ...nothing, res: 0.1, inf: 0.9 * 3, planets: 0.5, tech: 0.5 })
  expect(parts('66')).toEqual({ ...nothing, res: 0.8 * 3, inf: 0, planets: 0.5, legendary: 1.5 })
  expect(parts('39')).toEqual(nothing)
  expect(['43', '79', '116', '41', '42'].map((id) => parts(id).anomalies)).toEqual([-1, -0.75, 0.5, -0.25, 0])
})

it('counts a system for its nearest seat and splits one that is shared', () => {
  const reports = seatReports(map('6-standard', { '0,-2': '27', '1,-2': '65' }))
  const [first, second, third] = reports
  expect([first!.res, first!.inf, first!.planets]).toEqual([4 + 1, 2 + 0.5, 2.5])
  expect([second!.res, second!.planets, third!.planets]).toEqual([1, 0.5, 0])
  expect(first!.legendary).toEqual([{ name: 'Primor', shared: true }])
  expect(second!.legendary).toEqual([{ name: 'Primor', shared: true }])
})

it('counts a system for less the further it is from home, and for less again when it is shared', () => {
  const value = (key: string) => seatReports(map('6-standard', { [key]: '27' }))[0]!.value
  const whole = value('0,-2')
  expect(value('0,-1') / whole).toBeCloseTo(0.5, 9)
  expect(value('1,-2') / whole).toBeCloseTo(0.125, 9)
})

const balanced = (start: GameMap, seed: number, locked: ReadonlySet<string> = none, weights = usualWeights) => {
  let now = start
  for (const better of balance(start, locked, weights, seeded(seed))) if (better) now = better
  return now
}
const gapIn = (m: GameMap, weights = usualWeights) => gapOf(seatReports(m, weights).map((r) => r.value))

it('balances every even layout to close values with no seat short of planets, resources or influence', () => {
  for (const slug of ['3-standard', '4-hyperlanes', '5-hyperlanes', '6-standard', '8-hyperlanes']) {
    const start = deal(map(slug), none, options(Number(slug[0])), seeded(9)).map
    const now = balanced(start, 1)
    expect([slug, limitsBroken(now)]).toEqual([slug, []])
    expect(gapIn(now), slug).toBeLessThanOrEqual(0.5)
    expect(Object.values(now.tiles).sort()).toEqual(Object.values(start.tiles).sort())
    expect(problems(now)).toEqual([])
  }
})

it('names the seats furthest apart in what a high value cannot make up for', () => {
  const uneven = map('6-standard', { '0,-2': '35', '1,-3': '20' })
  const beside = limitsBroken(uneven).find((l) => l.kind === 'beside')!
  expect([beside.high, beside.most, beside.least]).toEqual([0, 3, 0])
  expect(beside.low).not.toBe(0)
})

it('scores each seat the same way in the report and in the balance', () => {
  const dealt = deal(map('6-standard'), none, options(6), seeded(4)).map
  for (const weights of [usualWeights, noTech, { ...usualWeights, distance: 1.5, supernova: -4, industrex: 5, nova: 2, res: 1 }]) {
    const reported = seatReports(dealt, weights).map((r) => r.value)
    const balanced = measure(dealt, weights).values(dealt.tiles)
    expect(reported).toHaveLength(balanced.length)
    reported.forEach((value, i) => expect(value).toBeCloseTo(balanced[i]!, 9))
  }
})

it('takes the way to Mecatol Rex into account', () => {
  const value = (placed: Record<string, string>) => seatReports(map('6-standard', placed))[0]!.parts.path
  expect(value({})).toBe(0)
  expect(value({ '0,-1': '43' })).toBe(-1)
  expect(value({ '0,-2': '42' })).toBe(-0.5)
  expect(value({ '0,-1': '44' })).toBe(-1)
  expect(value({ '0,-1': '41' })).toBe(-0.5)
  expect(value({ '1,-2': '43' })).toBe(0)
  expect(seatReports(map('7-standard'))[0]!.parts.path).toBe(-3)
})

it('takes the easiest way to Mecatol Rex when each has something different in it', () => {
  const spaces = [['0,0', 'rex'], ['0,-1', 'system'], ['1,-1', 'system'], ['1,-2', 'home']].map(([at, kind]) => {
    const [q, r] = at!.split(',').map(Number)
    return { q, r, kind, ...(kind === 'home' ? { seat: 0 } : {}) }
  }) as GameMap['spaces']
  const [seat] = seatReports({ spaces, tiles: { '0,-1': '43', '1,-1': '42' }, homes: {} })
  expect(seat!.through).toEqual(['nebula'])
  expect(seat!.parts.path).toBe(3 - 0.5)
})

it('changes the way to Mecatol Rex with the values it is given', () => {
  const path = (slug: string, placed: Record<string, string>, change: Partial<Weights>) => seatReports(map(slug, placed), { ...usualWeights, ...change })[0]!.parts.path
  expect(path('6-standard', { '0,-1': '43' }, { supernova: -5 })).toBe(-5)
  expect(path('6-standard', { '0,-2': '42' }, { nebula: 0 })).toBe(0)
  expect(path('7-standard', {}, { distance: 1 })).toBe(-1)
})

it('gives the named legendary planets their own worth', () => {
  const worth = (id: string) => systemParts(tileById.get(id)!, { ...usualWeights, legendary: 4, hopesEnd: 5 }).legendary
  expect([worth('66'), worth('65')]).toEqual([5, 4])
})

it('counts each thing for as much as it is said to be worth', () => {
  const value = (weights: Weights) => seatReports(map('6-standard', { '0,-2': '27' }), weights)[0]!.value
  expect(value({ ...usualWeights, tech: 2 }) - value(noTech)).toBeCloseTo(2, 9)
})

it('reports a seat with fewer than two systems beside its home to settle at the start', () => {
  const beside = (...ids: string[]) => {
    const keys = ['0,-2', '1,-3', '-1,-2']
    return problems(map('6-standard', Object.fromEntries(ids.map((id, i) => [keys[i]!, id])))).filter((p) => p.kind === 'start')
  }
  expect(beside('27', '26', '43')).toEqual([])
  expect(beside('27', '43', '46')).toEqual([{ kind: 'start', seat: 0, open: 1, missing: 1, between: ['0,-3'] }])
  expect(beside('43', '46', '47')).toMatchObject([{ open: 0, missing: 2 }])
  expect(beside('43')).toEqual([])
})

it('gives a seat with too few systems to settle at the start another one before balancing', () => {
  const spaces = boardBySlug.get('6-standard')!.spaces
  for (let seed = 1; seed <= 5; seed++) {
    let now = deal(map('6-standard'), none, options(6), seeded(seed)).map
    const reds = Object.keys(now.tiles).filter((key) => ['46', '47', '48', '49', '50'].includes(now.tiles[key]!))
    const tiles = { ...now.tiles }
    for (const [i, key] of ['0,-2', '1,-3', '-1,-2'].entries()) if (reds[i]) [tiles[key], tiles[reds[i]!]] = [tiles[reds[i]!]!, tiles[key]!]
    now = balanced({ spaces, tiles, homes: {} }, seed)
    expect([seed, problems(now).filter((p) => p.kind === 'start')]).toEqual([seed, []])
  }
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

it('balances by the values it is given', () => {
  const start = deal(map('6-standard'), none, options(6), seeded(7)).map
  const costly: Weights = { ...usualWeights, tech: 3 }
  expect(gapIn(balanced(start, 1, none, costly), costly)).toBeLessThanOrEqual(0.5)
})

it('never moves a locked tile', () => {
  const start = deal(map('6-standard'), none, options(6), seeded(3)).map
  const locked = new Set(Object.keys(start.tiles).slice(0, 12))
  const now = balanced(start, 1, locked)
  expect(now.tiles).not.toEqual(start.tiles)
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

const legendaries = (m: GameMap) => Object.values(m.tiles).filter((id) => tileById.get(id)!.planets.some((p) => p.leg)).length

it('deals at least the wormholes and legendary planets asked for', () => {
  for (const slug of ['3-standard', '4-hyperlanes', '6-standard', '8-hyperlanes']) {
    for (const pairs of [true, false]) {
      for (let seed = 1; seed <= 25; seed++) {
        const dealt = deal(map(slug), none, options(Number(slug[0]), { pairs, minAlpha: 3, minBeta: 2, minLegendary: 3, maxLegendary: 4 }), seeded(seed)).map
        const found = [carrying(dealt, 'alpha') >= 3, carrying(dealt, 'beta') >= 2, legendaries(dealt) >= 3 && legendaries(dealt) <= 4, problems(dealt).length]
        expect([slug, pairs, seed, ...found]).toEqual([slug, pairs, seed, true, true, true, 0])
      }
    }
  }
})

it('counts kept tiles towards the least of each', () => {
  const placed = { '0,-1': '26', '2,-1': '39', '0,2': '65' }
  const kept = new Set(Object.keys(placed))
  const alone = Array.from({ length: 60 }, (_, i) => deal(map('6-standard', placed), kept, options(6, { minAlpha: 2, minLegendary: 1, expansions: ['pok'] }), seeded(i + 1)).map)
  expect(alone.some((m) => carrying(m, 'alpha') === 2)).toBe(true)
  expect(alone.some((m) => legendaries(m) === 1)).toBe(true)
})

it('gives what it can when the least cannot be reached', () => {
  const dealt = deal(map('6-standard'), none, options(6, { expansions: [], minAlpha: 20, minBeta: 20, minLegendary: 20 }), seeded(3))
  expect(dealt.short).toBe(0)
  expect(carrying(dealt.map, 'alpha')).toBe(tiles.filter((t) => t.expansion === 'base' && t.type !== 'green' && t.worm.includes('alpha')).length)
  const limited = deal(map('6-standard'), none, options(6, { minLegendary: 5, maxLegendary: 2 }), seeded(3)).map
  expect(legendaries(limited)).toBe(2)
})
