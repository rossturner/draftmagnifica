import { GameError } from '../draft/model.ts'
import { tileById } from '../map/tiles.ts'
import { isOpen } from '../map/value.ts'
import { FRONT_SLOT, HOME_SLOTS, PATH_SLOTS, slotsOf } from './slots.ts'
import { NUCLEUS_FEWEST_PLANETS, NUCLEUS_MOST_LEGENDARY, NUCLEUS_MOST_PLANETS, redsWanted, spread, type Style, usualRules } from './styles.ts'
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

export { usualRules }
export const ruleNames = Object.keys(usualRules) as (keyof SliceRules)[]

const tile = (id: string) => tileById.get(id)!
export const has = (kind: string) => (id: string) => tile(id).worm.includes(kind)
export const legendary = (id: string) => tile(id).planets.some((p) => p.leg)
const anomaly = (id: string) => tile(id).anom.length > 0

export const near = (a: string, b: string) => {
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

export function placementFails(tiles: readonly string[], rules: SliceRules, style: Style = 'milty'): string[] {
  const at = spread(style, tiles)
  const fails: string[] = []
  if (TOUCHING.some(([i, j]) => at[i] && at[j] && anomaly(at[i]) && anomaly(at[j]))) fails.push('anomalies')
  if (HOME_SLOTS.filter((i) => at[i] && isOpen(at[i])).length < Math.min(rules.minOpen, tiles.filter((id) => isOpen(id)).length)) fails.push('open')
  return fails
}

export function sliceFails(tiles: readonly string[], rules: SliceRules, style: Style = 'milty'): string[] {
  const fails: string[] = []
  const value = sliceValue(tiles, style)
  if (value < rules.minValue || value > rules.maxValue) fails.push('value')
  const { resources, influence, flex } = optimal(tiles)
  if (resources + flex < rules.minResources) fails.push('resources')
  if (influence + flex < rules.minInfluence) fails.push('influence')
  if (tiles.filter(has('alpha')).length > 1 || tiles.filter(has('beta')).length > 1 || tiles.filter(legendary).length > 1) fails.push('features')
  const planets = tiles.reduce((n, id) => n + tile(id).planets.length, 0)
  if (style === 'nucleus' && (planets < NUCLEUS_FEWEST_PLANETS || planets > NUCLEUS_MOST_PLANETS)) fails.push('planets')
  return [...fails, ...placementFails(tiles, rules, style)]
}

export const safePath = (tiles: readonly string[], style: Style = 'milty') => {
  const at = spread(style, tiles)
  return PATH_SLOTS.every((i) => !at[i] || !anomaly(at[i]))
}
export const frontPlanet = (tiles: readonly string[], style: Style = 'milty') => {
  const front = spread(style, tiles)[FRONT_SLOT]
  return !!front && tile(front).planets.length > 0 && !anomaly(front)
}
export const highNext = (tiles: readonly string[], style: Style = 'milty') => {
  const at = spread(style, tiles)
  return HOME_SLOTS.some((i) => at[i] && tierOf.get(at[i]) === 'high')
}

export function setFails(slices: readonly string[][], rules: SliceRules, style: Style = 'milty'): string[] {
  const all = slices.flat()
  const fails: string[] = []
  if (all.filter(has('alpha')).length < rules.minAlpha) fails.push('alpha')
  if (all.filter(has('beta')).length < rules.minBeta) fails.push('beta')
  const legendaries = all.filter(legendary).length
  if (legendaries < rules.minLegendary || legendaries > rules.maxLegendary) fails.push('legendary')
  if (slices.filter((s) => safePath(s, style)).length < rules.safePath) fails.push('safePath')
  if (slices.filter((s) => frontPlanet(s, style)).length < rules.frontPlanet) fails.push('frontPlanet')
  if (slices.filter((s) => highNext(s, style)).length < rules.highNext) fails.push('highNext')
  return fails
}

const red = (id: string) => tile(id).type === 'red'

export const onBoard = (players: number, slices: readonly string[][], style: Style) => slices.map((slice) => ({ slice, value: sliceValue(slice, style) })).sort((a, b) => b.value - a.value).slice(0, players).map(({ slice }) => slice)

const touchingAnomalies = (fixed: Record<string, string>) => {
  const placed = Object.entries(fixed)
  return placed.some(([a, x]) => placed.some(([b, y]) => a < b && near(a, b) && anomaly(x) && anomaly(y)))
}

export function rulesForSlices(style: Style, rules: SliceRules): SliceRules {
  if (style === 'eq') return { ...rules, minAlpha: 0, minBeta: 0, minLegendary: 0 }
  if (style === 'nucleus') return { ...rules, minAlpha: 0, minBeta: 0, minLegendary: 0, maxLegendary: 20, safePath: 0, frontPlanet: 0, highNext: 0 }
  return rules
}

export function boardFails(players: number, slices: readonly string[][], fixed: Record<string, string>, style: Style, rules: SliceRules, top = onBoard(players, slices, style)): string[] {
  const all = [...slices.flat(), ...Object.values(fixed)]
  const fails: string[] = []
  if ([...top.flat(), ...Object.values(fixed)].filter(red).length < redsWanted(players)) fails.push('reds')
  if (style === 'nucleus' && all.filter(legendary).length > NUCLEUS_MOST_LEGENDARY) fails.push('boardLegendary')
  if (style === 'eq') {
    if (all.filter(has('alpha')).length < rules.minAlpha) fails.push('alpha')
    if (all.filter(has('beta')).length < rules.minBeta) fails.push('beta')
    const legendaries = all.filter(legendary).length
    if (legendaries < rules.minLegendary || legendaries > rules.maxLegendary) fails.push('legendary')
  }
  if (touchingAnomalies(fixed)) fails.push('anomalies')
  return fails
}
