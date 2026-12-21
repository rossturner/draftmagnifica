import { drawableFrom, type Expansion } from '../map/tiles.ts'
import { fixedSpaces, redsWanted, sliceSize, type Style, tierChoices } from './styles.ts'

export type Tier = 'high' | 'med' | 'low' | 'red'

const span = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

const listed: Record<Tier, number[]> = {
  high: [28, 29, 30, 32, 33, 35, 36, 38, 69, 70, 71, 75, 98, 108, 110, 4261, 4262, 4263, 4264, 4266, 4268],
  med: [26, 27, 31, 34, 37, 64, 65, 66, 72, 73, 74, 76, 97, 99, 100, 101, 103, 105, 106, 107, 109, 111, ...span(4253, 4260), 4267],
  low: [...span(19, 25), ...span(59, 63), 102, 104],
  red: [...span(39, 50), 67, 68, ...span(77, 80), ...span(113, 117), ...span(4269, 4276)],
}

export const tierOf: ReadonlyMap<string, Tier> = new Map(Object.entries(listed).flatMap(([tier, ids]) => ids.map((id) => [String(id), tier as Tier])))

export function tieredTiles(expansions: readonly Expansion[]): Record<Tier, string[]> {
  const out: Record<Tier, string[]> = { high: [], med: [], low: [], red: [] }
  for (const tile of drawableFrom(expansions)) {
    const tier = tierOf.get(tile.id)
    if (tier) out[tier].push(tile.id)
  }
  return out
}

export function tierLimit(expansions: readonly Expansion[], style: Style): number {
  const t = tieredTiles(expansions)
  const blue = t.high.length + t.med.length + t.low.length
  if (style === 'eq') return Math.min(Math.floor(blue / 3), t.red.length)
  if (style === 'nucleus') return Math.min(Math.floor(blue / 2), t.red.length)
  return Math.min(t.high.length, t.med.length, t.low.length, Math.floor(t.red.length / 2))
}

// The largest count that passed 18 of 20 seeded draws under the style's default rules.
const RELIABLE: Partial<Record<Style, Record<string, Record<number, number>>>> = {
  eq: {
    pok: { 5: 10, 6: 10, 7: 10, 8: 10 },
    'pok,te': { 4: 13, 5: 12, 6: 12, 7: 13, 8: 12 },
    'pok,us': { 5: 13, 6: 14, 7: 14, 8: 14 },
    'pok,te,us': { 4: 16, 5: 16, 6: 14, 7: 16, 8: 16 },
  },
  nucleus: {
    pok: { 6: 13, 8: 12 },
    'pok,te': { 6: 17, 8: 16 },
    'pok,us': { 6: 18, 8: 18 },
    'pok,te,us': { 6: 21, 8: 20 },
  },
}

const tileSets = (expansions: readonly Expansion[]) => (['pok', 'te', 'us'] as const).filter((id) => expansions.includes(id)).join()

export function maxSlices(expansions: readonly Expansion[], style: Style, players: number): number {
  if (style === 'milty') return tierLimit(expansions, style)
  const tiles = Object.values(tieredTiles(expansions)).flat()
  const reds = tiles.filter((id) => tierOf.get(id) === 'red').length
  const fewestReds = Math.min(...tierChoices[style].map((c) => c.tiers.filter((tier) => tier === 'red').length))
  const forTiles = Math.floor((tiles.length - fixedSpaces(style, players).length) / sliceSize(style))
  const forReds = fewestReds > 0 ? players + Math.floor((reds - Math.max(redsWanted(players), players * fewestReds)) / fewestReds) : Infinity
  const reliable = RELIABLE[style]?.[tileSets(expansions)]?.[players] ?? Infinity
  return Math.min(tierLimit(expansions, style), forTiles, forReds, reliable)
}

export function leftover(expansions: readonly Expansion[], used: Iterable<string>): string[] {
  const taken = new Set(used)
  return Object.values(tieredTiles(expansions)).flat().filter((id) => !taken.has(id))
}
