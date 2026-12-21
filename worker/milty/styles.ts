import { boardBySlug } from '../map/boards.ts'
import { spaceKey } from '../map/spaces.ts'
import { MILTY_LAYOUTS, slotsOf } from './slots.ts'
import type { Tier } from './tiers.ts'

export type Style = 'milty' | 'eq' | 'nucleus'
export const styles: readonly Style[] = ['milty', 'eq', 'nucleus']

export const styleSlots: Record<Style, readonly number[]> = { milty: [0, 1, 2, 3, 4], eq: [0, 1, 2, 4], nucleus: [0, 1, 2] }
export const sliceSize = (style: Style) => styleSlots[style].length

const choice = (weight: number, ...tiers: Tier[]) => ({ weight, tiers })
export const tierChoices: Record<Style, readonly { weight: number; tiers: readonly Tier[] }[]> = {
  milty: [choice(1, 'high', 'med', 'low', 'red', 'red')],
  eq: [
    choice(2, 'red', 'red', 'high', 'high'),
    choice(3, 'red', 'red', 'high', 'med'),
    choice(1, 'red', 'red', 'med', 'med'),
    choice(2, 'red', 'high', 'med', 'low'),
    choice(3, 'red', 'high', 'low', 'low'),
    choice(2, 'red', 'med', 'med', 'low'),
    choice(1, 'red', 'med', 'low', 'low'),
  ],
  nucleus: [
    choice(1, 'red', 'high', 'high'),
    choice(1, 'red', 'high', 'med'),
    choice(1, 'red', 'med', 'med'),
    choice(1, 'red', 'med', 'low'),
    choice(1, 'red', 'low', 'low'),
    choice(1, 'red', 'low', 'high'),
  ],
}

export const styleFits = (style: Style, players: number) => players in MILTY_LAYOUTS && (style !== 'nucleus' || players === 6 || players === 8)

const EQ_MIN = 4.5
const EQ_MAX = 10
const EQ_RES = 2
const EQ_INF = 3
const NUCLEUS_MIN = 4
const NUCLEUS_MAX = 11.5
export const NUCLEUS_WEDGE_MIN = 0.6
export const NUCLEUS_WEDGE_MAX = 3.9
export const NUCLEUS_WEDGE_SPREAD = 3.6
export const NUCLEUS_FEWEST_PLANETS = 2
export const NUCLEUS_MOST_PLANETS = 5
export const NUCLEUS_MOST_LEGENDARY = 4

export interface SliceRules {
  minValue: number
  maxValue: number
  minResources: number
  minInfluence: number
  minOpen: number
  minAlpha: number
  minBeta: number
  minLegendary: number
  maxLegendary: number
  safePath: number
  frontPlanet: number
  highNext: number
}

export const usualRules: SliceRules = { minValue: 7, maxValue: 12, minResources: 3, minInfluence: 4, minOpen: 2, minAlpha: 2, minBeta: 2, minLegendary: 1, maxLegendary: 3, safePath: 0, frontPlanet: 0, highNext: 0 }

export const usualRulesFor: Record<Style, SliceRules> = {
  milty: usualRules,
  eq: { ...usualRules, minValue: EQ_MIN, maxValue: EQ_MAX, minResources: EQ_RES, minInfluence: EQ_INF },
  nucleus: { ...usualRules, minValue: NUCLEUS_MIN, maxValue: NUCLEUS_MAX, minResources: 0, minInfluence: 0, minAlpha: 0, minBeta: 0, minLegendary: 0, maxLegendary: 20 },
}

const unusedByNucleus = ['minAlpha', 'minBeta', 'minLegendary', 'maxLegendary', 'safePath', 'frontPlanet', 'highNext'] as const

export const styleRules = (style: Style, rules: SliceRules): SliceRules => (style === 'nucleus' ? { ...rules, ...Object.fromEntries(unusedByNucleus.map((name) => [name, usualRulesFor.nucleus[name]])) } : rules)

export const spread = (style: Style, tiles: readonly string[]): (string | undefined)[] => {
  const out: (string | undefined)[] = [undefined, undefined, undefined, undefined, undefined]
  styleSlots[style].forEach((slot, i) => { out[slot] = tiles[i] })
  return out
}

export const sliceKeys = (style: Style, players: number, seat: number): string[] => styleSlots[style].map((slot) => slotsOf(players)[seat]![slot]!)

const systemKeys = (players: number) => boardBySlug.get(MILTY_LAYOUTS[players]!)!.spaces.filter((s) => s.kind === 'system').map(spaceKey)

const fixedKnown = new Map<string, readonly string[]>()

export function fixedSpaces(style: Style, players: number): string[] {
  const id = `${style}${players}`
  if (!fixedKnown.has(id)) {
    const inSlices = new Set(Array.from({ length: players }, (_, seat) => sliceKeys(style, players, seat)).flat())
    fixedKnown.set(id, systemKeys(players).filter((key) => !inSlices.has(key)))
  }
  return [...fixedKnown.get(id)!]
}

const spaceCounts = new Map(Object.keys(MILTY_LAYOUTS).map((players) => [Number(players), systemKeys(Number(players)).length]))

export const redsWanted = (players: number) => Math.floor((11 * spaceCounts.get(players)!) / 30)
