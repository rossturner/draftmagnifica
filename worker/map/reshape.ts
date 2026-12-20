import { type At, fitPrintedLanes, type GameMap, ringOf, ringOrder, sameLanes, seatHomes, type Space, spaceKey } from './spaces.ts'
import { tiles } from './tiles.ts'

export type Content = { kind: 'system' } | { kind: 'home' } | { kind: 'lane'; tile: string; turn: number } | null

export const MAX_SEATS = 9
const MAX_RINGS = 6

const outerRing = (spaces: readonly Space[]) => Math.max(...spaces.map(ringOf))
const homeKeys = (spaces: readonly Space[]) => spaces.filter((s) => s.kind === 'home').map(spaceKey)

function rebuilt(map: GameMap, spaces: Space[], factions: Map<string, string>): GameMap {
  const before = new Set(homeKeys(map.spaces))
  const after = homeKeys(spaces)
  const seated = after.length === before.size && after.every((key) => before.has(key)) ? spaces : seatHomes(spaces)
  const systems = new Set(seated.filter((s) => s.kind === 'system').map(spaceKey))
  const homes: Record<number, string> = {}
  for (const s of seated) if (s.kind === 'home' && factions.has(spaceKey(s))) homes[s.seat] = factions.get(spaceKey(s))!
  return { spaces: seated, tiles: Object.fromEntries(Object.entries(map.tiles).filter(([key]) => systems.has(key))), homes }
}

const factionsOf = (map: GameMap) =>
  new Map(map.spaces.flatMap((s): [string, string][] => (s.kind === 'home' && map.homes[s.seat] ? [[spaceKey(s), map.homes[s.seat]!]] : [])))

const same = (space: Space | undefined, content: Content) => {
  if (!space || !content) return !space && !content
  if (space.kind !== content.kind) return false
  return space.kind !== 'lane' || content.kind !== 'lane' || (space.tile === content.tile && space.turn === content.turn)
}

export function setSpace(map: GameMap, { q, r }: At, content: Content): GameMap {
  const key = spaceKey({ q, r })
  const others = map.spaces.filter((s) => spaceKey(s) !== key)
  if (key === '0,0' || same(map.spaces.find((s) => spaceKey(s) === key), content)) return map
  if (!content) return others.length < 2 ? map : rebuilt(map, others, factionsOf(map))
  if (content.kind === 'home') return homeKeys(others).length >= MAX_SEATS ? map : rebuilt(map, [...others, { q, r, kind: 'home', seat: 0 }], factionsOf(map))
  if (content.kind === 'system') return rebuilt(map, [...others, { q, r, kind: 'system' }], factionsOf(map))
  const fitted = fitPrintedLanes([{ q, r, ...content }, ...others])
  return fitted.buildable ? rebuilt(map, fitted.spaces, factionsOf(map)) : map
}

export function moveHome(map: GameMap, from: string, to: string): GameMap {
  const home = map.spaces.find((s) => spaceKey(s) === from)
  if (home?.kind !== 'home' || from === to || to === '0,0') return map
  const [q, r] = to.split(',').map(Number) as [number, number]
  const target = map.spaces.find((s) => spaceKey(s) === to)
  const factions = factionsOf(map)
  const [mine, theirs] = [factions.get(from), factions.get(to)]
  factions.delete(from)
  factions.delete(to)
  if (mine) factions.set(to, mine)
  if (theirs) factions.set(from, theirs)
  const left: Space = target?.kind === 'home' ? home : { q: home.q, r: home.r, kind: 'system' }
  const moved: Space = target?.kind === 'home' ? target : { q, r, kind: 'home', seat: home.seat }
  return rebuilt(map, [...map.spaces.filter((s) => s !== home && s !== target), left, moved], factions)
}

export function emptyPositions(spaces: readonly Space[]): At[] {
  const taken = new Set(spaces.map(spaceKey))
  const outer = outerRing(spaces)
  return ringOrder(Math.max(outer, Math.min(outer + 1, MAX_RINGS))).filter((at) => !taken.has(spaceKey(at)))
}

export function addRing(map: GameMap): GameMap {
  const empty = emptyPositions(map.spaces)
  const outer = outerRing(map.spaces)
  const ring = empty.some((at) => ringOf(at) === outer) ? outer : outer + 1
  const added = empty.filter((at) => ringOf(at) === ring).map((at): Space => ({ ...at, kind: 'system' }))
  return added.length ? { ...map, spaces: [...map.spaces, ...added] } : map
}

export function removeRing(map: GameMap): GameMap {
  const outer = outerRing(map.spaces)
  const kept = map.spaces.filter((s) => ringOf(s) < outer)
  return kept.length < 2 ? map : rebuilt(map, kept, factionsOf(map))
}

const TURNS = [0, 1, 2, 3, 4, 5]
export const laneKinds: { tile: string; same: string[] }[] = tiles.filter((t) => t.lanes).reduce<{ tile: string; same: string[] }[]>((kinds, { id }) => {
  if (kinds.some((k) => k.same.includes(id))) return kinds
  return [...kinds, { tile: id, same: [...new Set(TURNS.flatMap((turn) => sameLanes(id, turn).map((s) => s.tile)))] }]
}, [])

export function lanesLeft(spaces: readonly Space[], tile: string): number {
  const trial = [...spaces]
  for (let left = 0; ; left++) {
    trial.push({ q: 99 + left, r: 0, kind: 'lane', tile, turn: 0 })
    if (!fitPrintedLanes(trial).buildable) return left
  }
}
