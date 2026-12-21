import { GameError } from '../draft/model.ts'
import { tileById } from '../map/tiles.ts'
import { isOpen } from '../map/value.ts'
import { FRONT_SLOT, HOME_SLOTS, PATH_SLOTS, slotsOf } from './slots.ts'
import { tierOf } from './tiers.ts'
import { optimal, sliceValue } from './value.ts'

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

export const usualRules: SliceRules = { minValue: 7.5, maxValue: 12.5, minResources: 3, minInfluence: 4, minOpen: 2, minAlpha: 2, minBeta: 2, minLegendary: 1, maxLegendary: 3, safePath: 0, frontPlanet: 0, highNext: 0 }
export const ruleNames = Object.keys(usualRules) as (keyof SliceRules)[]

const tile = (id: string) => tileById.get(id)!
export const has = (kind: string) => (id: string) => tile(id).worm.includes(kind)
export const legendary = (id: string) => tile(id).planets.some((p) => p.leg)
const anomaly = (id: string) => tile(id).anom.length > 0

const near = (a: string, b: string) => {
  const [aq, ar] = a.split(',').map(Number) as [number, number]
  const [bq, br] = b.split(',').map(Number) as [number, number]
  const dq = aq - bq, dr = ar - br
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr)) === 1
}
const shape = slotsOf(6)[0]!
export const TOUCHING: readonly [number, number][] = shape.flatMap((a, i) => shape.flatMap((b, j) => (j > i && near(a, b) ? [[i, j] as [number, number]] : [])))

export function checkRules(rules: SliceRules): void {
  const whole = (n: number) => Number.isInteger(n) && n >= 0 && n <= 20
  const counts = ruleNames.filter((name) => name !== 'minValue' && name !== 'maxValue')
  if (!counts.every((name) => whole(rules[name]))) throw new GameError('invalid', 'Each slice rule must be a whole number from 0 to 20.', 'rules')
  if (!(rules.minValue >= 0 && rules.maxValue <= 40)) throw new GameError('invalid', 'Each slice value must be from 0 to 40.', 'rules')
  if (!(rules.minValue <= rules.maxValue)) throw new GameError('invalid', 'The lowest slice value must be no higher than the highest.', 'rules')
  if (rules.minLegendary > rules.maxLegendary) throw new GameError('invalid', 'The fewest legendary planets must be no more than the most.', 'rules')
  if (rules.minOpen !== 0 && rules.minOpen !== 2) throw new GameError('invalid', 'Open systems next to home is on or off.', 'rules')
}

export function placementFails(tiles: readonly string[], rules: SliceRules): string[] {
  const fails: string[] = []
  if (TOUCHING.some(([i, j]) => anomaly(tiles[i]!) && anomaly(tiles[j]!))) fails.push('anomalies')
  if (HOME_SLOTS.filter((i) => isOpen(tiles[i])).length < Math.min(rules.minOpen, tiles.filter((id) => isOpen(id)).length)) fails.push('open')
  return fails
}

export function sliceFails(tiles: readonly string[], rules: SliceRules): string[] {
  const fails: string[] = []
  const value = sliceValue(tiles)
  if (value < rules.minValue || value > rules.maxValue) fails.push('value')
  const { resources, influence, flex } = optimal(tiles)
  if (resources + flex < rules.minResources) fails.push('resources')
  if (influence + flex < rules.minInfluence) fails.push('influence')
  if (tiles.filter(has('alpha')).length > 1 || tiles.filter(has('beta')).length > 1 || tiles.filter(legendary).length > 1) fails.push('features')
  return [...fails, ...placementFails(tiles, rules)]
}

export const safePath = (tiles: readonly string[]) => PATH_SLOTS.every((i) => !anomaly(tiles[i]!))
export const frontPlanet = (tiles: readonly string[]) => tile(tiles[FRONT_SLOT]!).planets.length > 0 && !anomaly(tiles[FRONT_SLOT]!)
export const highNext = (tiles: readonly string[]) => HOME_SLOTS.some((i) => tierOf.get(tiles[i]!) === 'high')

export function setFails(slices: readonly string[][], rules: SliceRules): string[] {
  const all = slices.flat()
  const fails: string[] = []
  if (all.filter(has('alpha')).length < rules.minAlpha) fails.push('alpha')
  if (all.filter(has('beta')).length < rules.minBeta) fails.push('beta')
  const legendaries = all.filter(legendary).length
  if (legendaries < rules.minLegendary || legendaries > rules.maxLegendary) fails.push('legendary')
  if (slices.filter(safePath).length < rules.safePath) fails.push('safePath')
  if (slices.filter(frontPlanet).length < rules.frontPlanet) fails.push('frontPlanet')
  if (slices.filter(highNext).length < rules.highNext) fails.push('highNext')
  return fails
}
