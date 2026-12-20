import { type At, type GameMap, spaceKey } from '../../worker/map/spaces.ts'
import { type Expansion, offBoardFor, type Tile, tileById } from '../../worker/map/tiles.ts'
import { laneRoutes, movesFrom, nearestSeats, neighbours } from '../../worker/map/moves.ts'
import { playerColours } from '../theme.ts'
import { layout } from './layout.ts'
import { WORM } from './overlay.ts'

export type Point = [x: number, y: number]
export type Colouring = 'none' | 'selected' | 'rex' | 'home'
export type Border = { key: string; colours: { colour: string; towards: Point | null }[] } & ({ seats: number[] } | { moves: number })
export type Line = { from: Point; to: Point; worm: string; partner: string }
export type Aside = { key: string; tile: string; at: Point }

export const seatColours = ['red', 'blue', 'yellow', 'purple', 'green', 'black', 'orange', 'pink', 'grey'].map((id) => playerColours[id]!)
export const seatEdge = (colour: string) => (colour === playerColours.black ? '#dfe4ee' : '#070910')
export const moveColours = ['#ffffff', '#c9d1de', '#98a3b8', '#6b768c']
export const wormColours: Record<string, string> = Object.fromEntries(Object.entries(WORM).map(([kind, [colour]]) => [kind, colour!]))

export const middle = ({ q, r }: At): Point => [150 * q, 173.2 * (r + q / 2)]

export function extent(points: readonly Point[]) {
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  return { left: Math.min(...xs) - 100, right: Math.max(...xs) + 100, top: Math.min(...ys) - 86.6, bottom: Math.max(...ys) + 86.6 }
}

export function asides(map: GameMap, expansions: readonly Expansion[]): Aside[] {
  const factions = Object.values(map.homes)
  const ids = [...(expansions.includes('pok') ? ['82'] : []), ...offBoardFor(factions)]
  const points = map.spaces.map(middle)
  const { left, right, top, bottom } = extent(points)
  const corners: [number, number, number][] = [[left + 100, bottom - 86.6, 1], [right - 100, bottom - 86.6, 1], [right - 100, top + 86.6, -1]]
  return ids.map((tile, i) => {
    const [x, start, step] = corners[i]!
    let y = start
    while (points.some((p) => Math.hypot(p[0] - x, p[1] - y) < 190)) y += step * 20
    return { key: `#${tile}`, tile, at: [x, y] }
  })
}

export function tileFinder(map: GameMap, expansions: readonly Expansion[]) {
  const spaces = new Map(map.spaces.map((s) => [spaceKey(s), s]))
  return (key: string): Tile | undefined => {
    if (key.startsWith('#')) return tileById.get(key.slice(1))
    const space = spaces.get(key)
    if (!space) return undefined
    if (space.kind === 'rex') return tileById.get(expansions.includes('te') ? '112' : '18')
    if (space.kind === 'lane') return tileById.get(space.tile)
    return tileById.get((space.kind === 'home' ? map.homes[space.seat] : map.tiles[key]) ?? '')
  }
}

export function borders(map: GameMap, colouring: Colouring, selected: string | null): Border[] {
  if (colouring === 'none') return []
  const near = neighbours(map.spaces)
  if (colouring === 'home') {
    const homes = new Map(map.spaces.flatMap((s) => (s.kind === 'home' ? [[s.seat, middle(s)] as const] : [])))
    return [...nearestSeats(map.spaces, near)].filter(([, seats]) => seats.length).map(([key, seats]) => ({
      key,
      colours: seats.map((seat) => ({ colour: seatColours[seat % 9]!, towards: homes.get(seat)! })),
      seats,
    }))
  }
  const start = colouring === 'rex' ? '0,0' : selected
  if (!start || !near.has(start)) return []
  return [...movesFrom(near, start)].filter(([, moves]) => moves > 0).map(([key, moves]) => ({
    key,
    colours: [{ colour: moveColours[Math.min(moves, 4) - 1]!, towards: null }],
    moves,
  }))
}

export const CORNERS: Point[] = [[-50, -86.6], [50, -86.6], [100, 0], [50, 86.6], [-50, 86.6], [-100, 0]]
export const hexPoints = CORNERS.map((corner) => corner.join(',')).join(' ')

export function borderPaths(at: Point, colours: Border['colours'], scale = 0.9): { colour: string; d: string }[] {
  const corner = (i: number): Point => [at[0] + CORNERS[i % 6]![0] * scale, at[1] + CORNERS[i % 6]![1] * scale]
  if (colours.length === 1) return [{ colour: colours[0]!.colour, d: `M${CORNERS.map((_, i) => corner(i).map((n) => n.toFixed(1)).join(',')).join('L')}Z` }]
  const paths = new Map<string, string>()
  for (let side = 0; side < 6; side++) {
    for (let part = 0; part < 12; part++) {
      const along = (n: number): Point => [0, 1].map((axis) => corner(side)[axis]! + ((corner(side + 1)[axis]! - corner(side)[axis]!) * n) / 12) as Point
      const [a, b] = [along(part), along(part + 1)]
      const facing = (to: Point) => {
        const reach = Math.hypot(to[0] - at[0], to[1] - at[1])
        return (((a[0] + b[0]) / 2 - at[0]) * (to[0] - at[0]) + ((a[1] + b[1]) / 2 - at[1]) * (to[1] - at[1])) / reach
      }
      const owner = colours.reduce((best, c) => (facing(c.towards!) > facing(best.towards!) + 1e-6 ? c : best))
      paths.set(owner.colour, `${paths.get(owner.colour) ?? ''}M${a.map((n) => n.toFixed(1)).join(',')}L${b.map((n) => n.toFixed(1)).join(',')}`)
    }
  }
  return [...paths].map(([colour, d]) => ({ colour, d }))
}

export function wormLines(places: readonly { key: string; at: Point; tile: Tile | undefined }[], selected: string | null): Line[] {
  const from = places.find((p) => p.key === selected)
  if (!from?.tile?.worm.length) return []
  const symbol = (place: { at: Point; tile: Tile }, worm: string): Point => {
    const found = layout(place.tile).worms.find(([kind]) => kind === worm)
    return found ? [place.at[0] + found[1] - 100, place.at[1] + found[2] - 86.6] : place.at
  }
  return places.flatMap((place) => {
    const tile = place.tile
    if (!tile || place.key === selected) return []
    return from.tile!.worm.filter((worm) => tile.worm.includes(worm)).map((worm) => ({
      from: symbol({ at: from.at, tile: from.tile! }, worm), to: symbol({ at: place.at, tile }, worm), worm, partner: place.key,
    }))
  })
}

export function lanePaths(map: GameMap): string[] {
  const at = new Map(map.spaces.map((s) => [spaceKey(s), middle(s)]))
  return laneRoutes(map.spaces).map(({ from, to, through }) => {
    const points = [from, ...through, to].map((key) => at.get(key)!)
    const halfway = (a: Point, b: Point) => `${(a[0] + b[0]) / 2},${(a[1] + b[1]) / 2}`
    return `M${points[0]}L${halfway(points[0]!, points[1]!)}` + points.slice(1, -1).map((p, i) => `Q${p} ${halfway(p, points[i + 2]!)}`).join('') + `L${points.at(-1)}`
  })
}
