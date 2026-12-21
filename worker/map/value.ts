import { homesInOrder, homeTilesOf, movesFrom, nearestSeats, neighbours } from './moves.ts'
import { type GameMap, spaceKey } from './spaces.ts'
import { type Tile, tileById, tiles as allTiles } from './tiles.ts'

export const ingredients = ['res', 'inf', 'planets', 'tech', 'legendary', 'station', 'anomalies', 'wormholes', 'path'] as const
export type Ingredient = (typeof ingredients)[number]
export type Parts = Record<Ingredient, number>

export const usualWeights = {
  res: 0.8, inf: 0.9, either: 1, resLower: 0.1, infLower: 0.2, planet: 0.5, tech: 0.5, legendary: 1.5, hopesEnd: 1.5, industrex: 1.5, emelpar: 1.5, station: 0,
  scar: 0.5, nebulaNear: 0, rift: -0.25, asteroidNear: -0.75, nova: -1, wormhole: 0, distance: 3, supernova: -1, asteroidPath: -1, nebula: -0.5, riftPath: -0.5,
}
export type Weight = keyof typeof usualWeights
export type Weights = Record<Weight, number>
export const weightNames = Object.keys(usualWeights) as Weight[]

const NAMED: Record<string, Weight> = { "Hope's End": 'hopesEnd', Industrex: 'industrex', Emelpar: 'emelpar' }

export const anomalyWeights: Record<string, Weight> = { entropic_scar: 'scar', nebula: 'nebulaNear', gravity_rift: 'rift', asteroid_field: 'asteroidNear', supernova: 'nova' }
const pathWeights: Record<string, Weight> = { supernova: 'supernova', asteroid_field: 'asteroidPath', nebula: 'nebula', gravity_rift: 'riftPath' }
const CLOSED = ['supernova', 'asteroid_field']
const WANTED = 2

const NEAR = [1, 0.5, 0.25]
const CONTESTED = 0.5
export const countedAt = (moves: number, owners: number) => (NEAR[Math.min(moves, NEAR.length) - 1]! / owners) * (owners > 1 ? CONTESTED : 1)

export const limits = { beside: 1, res: 2, inf: 2 }
export type Limited = keyof typeof limits
const limited = Object.keys(limits) as Limited[]

const nothing = (): Parts => ({ res: 0, inf: 0, planets: 0, tech: 0, legendary: 0, station: 0, anomalies: 0, wormholes: 0, path: 0 })
export const isOpen = (id: string | undefined) => {
  const tile = tileById.get(id ?? '')
  return !!tile && tile.planets.length > 0 && !tile.anom.some((kind) => CLOSED.includes(kind))
}

export function systemParts(tile: Tile, weights: Weights = usualWeights): Parts {
  const parts = nothing()
  for (const planet of tile.planets) {
    if (planet.res > planet.inf) {
      parts.res += planet.res * weights.res
      parts.inf += planet.inf * weights.infLower
    } else if (planet.inf > planet.res) {
      parts.res += planet.res * weights.resLower
      parts.inf += planet.inf * weights.inf
    } else {
      parts.res += (planet.res * weights.either) / 2
      parts.inf += (planet.res * weights.either) / 2
    }
    parts.planets += weights.planet
    parts.tech += planet.tech.length * weights.tech
    if (planet.leg) parts.legendary += weights[NAMED[planet.name] ?? 'legendary']
    if (planet.station) parts.station += weights.station
  }
  for (const kind of tile.anom) parts.anomalies += anomalyWeights[kind] ? weights[anomalyWeights[kind]] : 0
  if (tile.type === 'blue' && tile.worm.some((kind) => kind === 'alpha' || kind === 'beta')) parts.wormholes += weights.wormhole
  return parts
}

const known = new WeakMap<Weights, Map<string, Parts>>()
function partsBy(weights: Weights) {
  const found = known.get(weights) ?? new Map(allTiles.map((tile) => [tile.id, systemParts(tile, weights)]))
  known.set(weights, found)
  return found
}

const total = (parts: Parts) => ingredients.reduce((sum, name) => sum + parts[name], 0)

type Sums = { value: number; res: number; inf: number; planets: number }
const summed = new WeakMap<Weights, Map<string, Sums>>()
function sumsBy(weights: Weights) {
  const parts = partsBy(weights)
  const found = summed.get(weights) ?? new Map(allTiles.map((tile) => [tile.id, {
    value: total(parts.get(tile.id)!), res: tile.planets.reduce((sum, p) => sum + p.res, 0), inf: tile.planets.reduce((sum, p) => sum + p.inf, 0), planets: tile.planets.length,
  }]))
  summed.set(weights, found)
  return found
}

export type Listed<T> = { name: T; shared: boolean }
export type SeatReport = {
  seat: number
  value: number
  parts: Parts
  systems: Listed<string>[]
  res: number
  inf: number
  planets: number
  beside: number
  empty: number
  traits: Record<string, number>
  anomalies: Record<string, { amount: number; worth: number }>
  tech: Listed<string>[]
  legendary: Listed<string>[]
  wormholes: Listed<string>[]
  open: { systems: number; open: number }
  rex: number
  through: string[]
}

export function measure(map: GameMap, weights: Weights = usualWeights) {
  const near = neighbours(map.spaces)
  const nearest = nearestSeats(map.spaces, near)
  const homes = homesInOrder(map.spaces)
  const systems = new Set(map.spaces.filter((s) => s.kind === 'system').map(spaceKey))
  const starts: Start[] = homes.map((home) => ({ seat: home.seat, home: spaceKey(home), systems: near.get(spaceKey(home))!.filter((key) => systems.has(key)) }))
  const moves = homes.map((home) => movesFrom(near, spaceKey(home)))
  const counted = homes.map((home, i) => [...nearest].flatMap(([key, owners]) => (owners.includes(home.seat) ? [{ key, owners: owners.length, beside: moves[i]!.get(key) === 1, part: countedAt(moves[i]!.get(key)!, owners.length) }] : [])))
  const routes = homes.map((home) => {
    const moves = movesFrom(near, spaceKey(home), new Set(homes.filter((h) => h !== home).map(spaceKey)))
    const before = new Map<string, string[]>()
    const trace = (key: string) => {
      if (before.has(key) || !moves.get(key)) return
      before.set(key, near.get(key)!.filter((other) => moves.get(other) === moves.get(key)! - 1))
      before.get(key)!.forEach(trace)
    }
    trace('0,0')
    return { length: moves.get('0,0') ?? Infinity, steps: [...before].sort(([a], [b]) => moves.get(a)! - moves.get(b)!) }
  })
  const path = (tiles: Record<string, string>) => routes.map(({ length, steps }) => {
    if (length === Infinity) return { worth: 0, through: [] }
    const best = new Map<string, { worth: number; through: string[] }>()
    for (const [key, before] of steps) {
      const easiest = before.map((other) => best.get(other) ?? { worth: 0, through: [] }).reduce((a, b) => (b.worth > a.worth ? b : a))
      const met = (tileById.get(tiles[key] ?? '')?.anom ?? []).filter((kind) => pathWeights[kind])
      best.set(key, { worth: met.reduce((sum, kind) => sum + weights[pathWeights[kind]!], easiest.worth), through: [...new Set([...easiest.through, ...met])] })
    }
    const { worth, through } = best.get('0,0')!
    return { worth: worth + (3 - length) * weights.distance, through }
  })
  const sums = sumsBy(weights)
  const values = (tiles: Record<string, string>) => {
    const paths = path(tiles)
    return counted.map((systems, i) => systems.reduce((sum, { key, part }) => sum + (sums.get(tiles[key] ?? '')?.value ?? 0) * part, paths[i]!.worth))
  }
  const holdings = (tiles: Record<string, string>): Record<Limited, number[]> => {
    const held: Record<Limited, number[]> = { beside: [], res: [], inf: [] }
    for (const systems of counted) {
      let [res, inf, beside] = [0, 0, 0]
      for (const system of systems) {
        const tile = sums.get(tiles[system.key] ?? '')
        if (!tile) continue
        res += tile.res * system.part
        inf += tile.inf * system.part
        if (system.beside) beside += tile.planets / system.owners
      }
      held.res.push(res)
      held.inf.push(inf)
      held.beside.push(beside)
    }
    return held
  }
  return { near, counted, homes, starts, homeTiles: homeTilesOf(map), path, values, holdings }
}

const bothAnomalies = (a: Tile, b: Tile) => a.anom.length > 0 && b.anom.length > 0
const shareWormhole = (a: Tile, b: Tile) => a.worm.some((worm) => b.worm.includes(worm))

export function clash(a: string, b: string): boolean {
  const [one, other] = [tileById.get(a)!, tileById.get(b)!]
  return bothAnomalies(one, other) || shareWormhole(one, other)
}

export const gapOf = (values: readonly number[]) => (values.length ? Math.max(...values) - Math.min(...values) : 0)

const beyond = (held: readonly number[], kind: Limited) => Math.max(0, gapOf(held) - limits[kind] - 1e-9)
export const excess = (holdings: Record<Limited, number[]>) => limited.reduce((sum, kind) => sum + beyond(holdings[kind], kind), 0)

export type Broken = { kind: Limited; low: number; least: number; high: number; most: number }
export function limitsBroken(map: GameMap): Broken[] {
  const { homes, holdings } = measure(map)
  const held = holdings(map.tiles)
  return limited.filter((kind) => beyond(held[kind], kind) > 0).map((kind) => {
    const [least, most] = [Math.min(...held[kind]), Math.max(...held[kind])]
    return { kind, low: homes[held[kind].indexOf(least)]!.seat, least, high: homes[held[kind].indexOf(most)]!.seat, most }
  })
}

export function seatReports(map: GameMap, weights: Weights = usualWeights): SeatReport[] {
  const partsById = partsBy(weights)
  const { near, counted, homes, starts, path } = measure(map, weights)
  const paths = path(map.tiles)
  return homes.map((home, i) => {
    const report: SeatReport = {
      seat: home.seat, value: 0, parts: { ...nothing(), path: paths[i]!.worth }, systems: [], res: 0, inf: 0,
      planets: 0, beside: 0, empty: 0, traits: {}, anomalies: {}, tech: [], legendary: [], wormholes: [],
      open: { systems: starts[i]!.systems.length, open: starts[i]!.systems.filter((key) => isOpen(map.tiles[key])).length },
      rex: movesFrom(near, spaceKey(home)).get('0,0') ?? Infinity,
      through: paths[i]!.through,
    }
    for (const { key, owners, beside, part: scored } of counted[i]!) {
      const shared = owners > 1
      report.systems.push({ name: key, shared })
      const tile = tileById.get(map.tiles[key] ?? '')
      if (!tile) continue
      const part = 1 / owners
      const worth = partsById.get(tile.id)!
      for (const name of ingredients) report.parts[name] += worth[name] * scored
      report.planets += tile.planets.length * part
      if (beside) report.beside += tile.planets.length * part
      if (!tile.planets.length) report.empty += part
      for (const kind of tile.anom) {
        const before = report.anomalies[kind] ?? { amount: 0, worth: 0 }
        report.anomalies[kind] = { amount: before.amount + part, worth: before.worth + (anomalyWeights[kind] ? weights[anomalyWeights[kind]] : 0) * scored }
      }
      for (const name of tile.worm) report.wormholes.push({ name, shared })
      for (const planet of tile.planets) {
        report.res += planet.res * part
        report.inf += planet.inf * part
        for (const trait of planet.trait) report.traits[trait] = (report.traits[trait] ?? 0) + part
        for (const name of planet.tech) report.tech.push({ name, shared })
        if (planet.leg) report.legendary.push({ name: planet.name, shared })
      }
    }
    report.value = total(report.parts)
    return report
  })
}

export type Start = { seat: number; home: string; systems: string[] }
export type Layout = { near: ReadonlyMap<string, readonly string[]>; starts: readonly Start[]; homeTiles: Readonly<Record<string, string>> }
export type Problem =
  | { kind: 'anomalies' | 'wormholes'; between: [string, string] }
  | { kind: 'start'; seat: number; open: number; missing: number; between: [string] }

export function shortStarts(tiles: Record<string, string>, starts: readonly Start[]) {
  return starts.flatMap(({ seat, home, systems }): Extract<Problem, { kind: 'start' }>[] => {
    const open = systems.filter((key) => isOpen(tiles[key])).length
    const unknown = systems.filter((key) => !tiles[key]).length
    const missing = Math.min(WANTED, systems.length) - open - unknown
    return missing > 0 ? [{ kind: 'start', seat, open, missing, between: [home] }] : []
  })
}

export const missingStarts = (tiles: Record<string, string>, starts: readonly Start[]) => shortStarts(tiles, starts).reduce((sum, { missing }) => sum + missing, 0)

export function problemsIn(tiles: Record<string, string>, { near, starts, homeTiles }: Layout): Problem[] {
  const problems: Problem[] = shortStarts(tiles, starts)
  const all = { ...homeTiles, ...tiles }
  for (const [key, id] of Object.entries(tiles)) {
    const tile = tileById.get(id)!
    for (const other of near.get(key) ?? []) {
      if (!all[other] || (tiles[other] && other <= key) || !clash(id, all[other])) continue
      const beside = tileById.get(all[other])!
      if (bothAnomalies(tile, beside)) problems.push({ kind: 'anomalies', between: [key, other] })
      if (shareWormhole(tile, beside)) problems.push({ kind: 'wormholes', between: [key, other] })
    }
  }
  return problems
}
