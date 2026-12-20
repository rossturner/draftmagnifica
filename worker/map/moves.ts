import { EDGES, type Space, spaceKey, turned } from './spaces.ts'
import { tileById } from './tiles.ts'

export type Neighbours = ReadonlyMap<string, readonly string[]>

const leaving = (tile: string, turn: number, entered: number) =>
  turned(tileById.get(tile)!.lanes!, turn).flatMap(([a, b]) => (a === entered ? [b!] : b === entered ? [a!] : []))

export function neighbours(spaces: readonly Space[]): Neighbours {
  const at = new Map(spaces.map((s) => [spaceKey(s), s]))
  const follow = (q: number, r: number, entered: number, seen: Set<string>, found: Set<string>) => {
    const space = at.get(spaceKey({ q, r }))
    if (!space) return
    if (space.kind !== 'lane') {
      found.add(spaceKey(space))
      return
    }
    for (const leave of leaving(space.tile, space.turn, entered)) {
      const step = `${q},${r}:${entered}:${leave}`
      if (seen.has(step)) continue
      seen.add(step)
      follow(q + EDGES[leave]!.q, r + EDGES[leave]!.r, (leave + 3) % 6, seen, found)
    }
  }
  const result = new Map<string, string[]>()
  for (const space of spaces) {
    if (space.kind === 'lane') continue
    const found = new Set<string>()
    EDGES.forEach((edge, i) => follow(space.q + edge.q, space.r + edge.r, (i + 3) % 6, new Set(), found))
    found.delete(spaceKey(space))
    result.set(spaceKey(space), [...found])
  }
  return result
}

export function movesFrom(near: Neighbours, start: string, closed: ReadonlySet<string> = new Set()): Map<string, number> {
  const moves = new Map([[start, 0]])
  const queue = [start]
  for (let i = 0; i < queue.length; i++) {
    const here = queue[i]!
    for (const next of near.get(here) ?? []) {
      if (moves.has(next) || closed.has(next)) continue
      moves.set(next, moves.get(here)! + 1)
      queue.push(next)
    }
  }
  return moves
}

export const homesInOrder = (spaces: readonly Space[]) =>
  spaces.filter((s) => s.kind === 'home').sort((a, b) => a.seat - b.seat)

export function nearestSeats(spaces: readonly Space[], near: Neighbours = neighbours(spaces)): Map<string, number[]> {
  const homes = homesInOrder(spaces).map((home) => ({ seat: home.seat, moves: movesFrom(near, spaceKey(home)) }))
  const nearest = new Map<string, number[]>()
  for (const space of spaces) {
    if (space.kind !== 'system') continue
    const key = spaceKey(space)
    const least = Math.min(...homes.map((h) => h.moves.get(key) ?? Infinity))
    nearest.set(key, least === Infinity ? [] : homes.filter((h) => h.moves.get(key) === least).map((h) => h.seat))
  }
  return nearest
}

export type SeatFacts = { seat: number; rex: number; left: number; right: number; adjacent: number; one: number; two: number; three: number; share: number }

export function seatFacts(spaces: readonly Space[]): SeatFacts[] {
  const near = neighbours(spaces)
  const nearest = nearestSeats(spaces, near)
  const homes = homesInOrder(spaces)
  const systems = spaces.filter((s) => s.kind === 'system').map(spaceKey)
  const homeKeys = new Set(homes.map(spaceKey))
  return homes.map((home, i) => {
    const moves = movesFrom(near, spaceKey(home))
    const to = (other: number) => moves.get(spaceKey(homes[(other + homes.length) % homes.length]!)) ?? Infinity
    const at = (n: number) => systems.filter((key) => moves.get(key) === n).length
    return {
      seat: home.seat,
      rex: moves.get('0,0') ?? Infinity,
      left: to(i + 1),
      right: to(i - 1),
      adjacent: near.get(spaceKey(home))!.filter((key) => !homeKeys.has(key)).length,
      one: at(1),
      two: at(2),
      three: at(3),
      share: systems.reduce((sum, key) => sum + (nearest.get(key)!.includes(home.seat) ? 1 / nearest.get(key)!.length : 0), 0),
    }
  })
}

export type Route = { from: string; to: string; through: string[] }

export function laneRoutes(spaces: readonly Space[]): Route[] {
  const at = new Map(spaces.map((s) => [spaceKey(s), s]))
  const routes = new Map<string, Route>()
  const trace = (from: string, q: number, r: number, entered: number, through: string[]) => {
    const space = at.get(spaceKey({ q, r }))
    if (!space) return
    const key = spaceKey(space)
    if (space.kind !== 'lane') {
      const ends = [from, key].sort()
      if (through.length && from !== key) routes.set([...ends, ...[...through].sort()].join('|'), { from: ends[0]!, to: ends[1]!, through: from === ends[0] ? through : [...through].reverse() })
      return
    }
    if (through.filter((k) => k === key).length > 1) return
    for (const leave of leaving(space.tile, space.turn, entered)) trace(from, q + EDGES[leave]!.q, r + EDGES[leave]!.r, (leave + 3) % 6, [...through, key])
  }
  for (const space of spaces) {
    if (space.kind !== 'lane') EDGES.forEach((edge, i) => trace(spaceKey(space), space.q + edge.q, space.r + edge.r, (i + 3) % 6, []))
  }
  return [...routes.values()]
}
