import { homesInOrder, movesFrom, nearestSeats, neighbours } from './moves.ts'
import { type GameMap, spaceKey } from './spaces.ts'
import { type Tile, tileById, tiles as allTiles } from './tiles.ts'

export const ingredients = ['tech', 'legendary', 'station', 'scar', 'path'] as const
export type Ingredient = (typeof ingredients)[number]
export type Parts = { spend: number } & Record<Ingredient, number>

export const usualWeights = { tech: 0.5, legendary: 1, hopesEnd: 2, industrex: 2, emelpar: 3, station: 1, scar: 2, distance: 3, supernova: -2, nebula: -1 }
export type Weight = keyof typeof usualWeights
export type Weights = Record<Weight, number>
export const weightNames = Object.keys(usualWeights) as Weight[]

const NAMED: Record<string, Weight> = { "Hope's End": 'hopesEnd', Industrex: 'industrex', Emelpar: 'emelpar' }

export function systemParts(tile: Tile, weights: Weights = usualWeights): Parts {
  const parts: Parts = { spend: 0, tech: 0, legendary: 0, station: 0, scar: tile.anom.includes('entropic_scar') ? weights.scar : 0, path: 0 }
  for (const planet of tile.planets) {
    parts.spend += Math.max(planet.res, planet.inf)
    parts.tech += planet.tech.length * weights.tech
    if (planet.leg) parts.legendary += weights[NAMED[planet.name] ?? 'legendary']
    if (planet.station) parts.station += weights.station
  }
  return parts
}

const known = new WeakMap<Weights, Map<string, Parts>>()
function partsBy(weights: Weights) {
  const found = known.get(weights) ?? new Map(allTiles.map((tile) => [tile.id, systemParts(tile, weights)]))
  known.set(weights, found)
  return found
}

const total = (parts: Parts) => ingredients.reduce((sum, name) => sum + parts[name], parts.spend)

export type Listed<T> = { name: T; shared: boolean }
export type SeatReport = {
  seat: number
  value: number
  parts: Parts
  systems: Listed<string>[]
  res: number
  inf: number
  planets: number
  empty: number
  traits: Record<string, number>
  anomalies: Record<string, number>
  tech: Listed<string>[]
  legendary: Listed<string>[]
  wormholes: Listed<string>[]
  rex: number
}

export function measure(map: GameMap, weights: Weights = usualWeights) {
  const partsById = partsBy(weights)
  const near = neighbours(map.spaces)
  const nearest = nearestSeats(map.spaces, near)
  const homes = homesInOrder(map.spaces)
  const paths = new Map<string, number[]>()
  const path = (tiles: Record<string, string>) => {
    const blocked = ['supernova', 'nebula'].map((kind) => Object.keys(tiles).filter((key) => tileById.get(tiles[key]!)!.anom.includes(kind)).sort())
    const memo = blocked.map((keys) => keys.join(' ')).join('|')
    const known = paths.get(memo)
    if (known) return known
    const found = homes.map((home) => {
      const others = homes.filter((h) => h !== home).map(spaceKey)
      const reach = (closed: string[]) => movesFrom(near, spaceKey(home), new Set([...others, ...closed])).get('0,0') ?? Infinity
      const open = reach([])
      if (open === Infinity) return 0
      return (3 - open) * weights.distance + (reach(blocked[0]!) > open ? weights.supernova : 0) + (reach(blocked[1]!) > open ? weights.nebula : 0)
    })
    paths.set(memo, found)
    return found
  }
  const values = (tiles: Record<string, string>) => {
    const paths = path(tiles)
    const seats = new Map(homes.map((home, i) => [home.seat, paths[i]!]))
    for (const [key, owners] of nearest) {
      const tile = tiles[key]
      if (!tile) continue
      const worth = total(partsById.get(tile)!) / owners.length
      for (const seat of owners) seats.set(seat, seats.get(seat)! + worth)
    }
    return homes.map((home) => seats.get(home.seat)!)
  }
  return { near, nearest, homes, path, values }
}

export const gapOf = (values: readonly number[]) => (values.length ? Math.max(...values) - Math.min(...values) : 0)

export function seatReports(map: GameMap, weights: Weights = usualWeights): SeatReport[] {
  const partsById = partsBy(weights)
  const { near, nearest, homes, path } = measure(map, weights)
  const paths = path(map.tiles)
  return homes.map((home, i) => {
    const report: SeatReport = {
      seat: home.seat, value: 0, parts: { spend: 0, tech: 0, legendary: 0, station: 0, scar: 0, path: paths[i]! }, systems: [], res: 0, inf: 0,
      planets: 0, empty: 0, traits: {}, anomalies: {}, tech: [], legendary: [], wormholes: [],
      rex: movesFrom(near, spaceKey(home)).get('0,0') ?? Infinity,
    }
    for (const [key, owners] of nearest) {
      if (!owners.includes(home.seat)) continue
      const shared = owners.length > 1
      report.systems.push({ name: key, shared })
      const tile = tileById.get(map.tiles[key] ?? '')
      if (!tile) continue
      const part = 1 / owners.length
      const worth = partsById.get(tile.id)!
      for (const name of ['spend', ...ingredients] as const) report.parts[name] += worth[name] * part
      report.planets += tile.planets.length * part
      if (!tile.planets.length) report.empty += part
      for (const kind of tile.anom) report.anomalies[kind] = (report.anomalies[kind] ?? 0) + part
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

export type Problem = { kind: 'anomalies' | 'wormholes'; between: [string, string] }

export function problemsIn(tiles: Record<string, string>, near: ReadonlyMap<string, readonly string[]>): Problem[] {
  const problems: Problem[] = []
  for (const [key, id] of Object.entries(tiles)) {
    const tile = tileById.get(id)!
    for (const other of near.get(key) ?? []) {
      if (other <= key || !tiles[other]) continue
      const beside = tileById.get(tiles[other])!
      if (tile.anom.length && beside.anom.length) problems.push({ kind: 'anomalies', between: [key, other] })
      if (tile.worm.some((w) => beside.worm.includes(w))) problems.push({ kind: 'wormholes', between: [key, other] })
    }
  }
  return problems
}
