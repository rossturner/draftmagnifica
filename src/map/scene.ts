import { type At, type GameMap, spaceKey } from '../../worker/map/spaces.ts'
import { type Expansion, homeOf, offBoardFor, type Tile, tileById } from '../../worker/map/tiles.ts'
import { movesFrom, nearestSeats, neighbours } from '../../worker/map/moves.ts'
import { blackEdge, playerColours } from '../theme.ts'
import { layout } from './layout.ts'
import { WORM } from './overlay.ts'

export type Point = [x: number, y: number]
export type Colouring = 'none' | 'selected' | 'rex' | 'home' | 'placer'
export type Border = { key: string; colours: { colour: string; towards: Point | null }[] } & ({ seats: number[] } | { moves: number })
export type Line = { from: Point; to: Point; worm: string; partner: string }
export type Aside = { key: string; tile: string; seat: number; at: Point }

export const seatColours = ['red', 'blue', 'yellow', 'purple', 'green', 'black', 'orange', 'pink', 'grey'].map((id) => playerColours[id]!)
export const seatEdge = (colour: string) => (colour === playerColours.black ? blackEdge : '#070910')
export type MapSeat = { name: string | null; colour: string }
export const usualColour = (seat: number) => seatColours[seat % 9]!
export const colourOf = (seats: readonly MapSeat[] | undefined, seat: number) => seats?.[seat]?.colour ?? usualColour(seat)
export const moveColours = ['#ffffff', '#c9d1de', '#98a3b8', '#6b768c']
export const wormColours: Record<string, string> = Object.fromEntries(Object.entries(WORM).map(([kind, [colour]]) => [kind, colour!]))

export const middle = ({ q, r }: At): Point => [150 * q, 173.2 * (r + q / 2)]

export function extent(points: readonly Point[]) {
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  return { left: Math.min(...xs) - 100, right: Math.max(...xs) + 100, top: Math.min(...ys) - 86.6, bottom: Math.max(...ys) + 86.6 }
}

export function asides(map: GameMap): Aside[] {
  const ids = offBoardFor(Object.values(map.homes))
  const points = map.spaces.map(middle)
  const { left, right, bottom } = extent(points)
  const corners = [left + 100, right - 100]
  return ids.map((tile, i) => {
    const x = corners[i]!
    let y = bottom - 86.6
    while (points.some((p) => Math.hypot(p[0] - x, p[1] - y) < 190)) y += 20
    const seat = Number(Object.entries(map.homes).find(([, home]) => home === homeOf(tile))![0])
    return { key: `#${tile}`, tile, seat, at: [x, y] }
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

export function systemsOn(map: GameMap, expansions: readonly Expansion[]) {
  const find = tileFinder(map, expansions)
  const beside = asides(map)
  const keys = [...map.spaces.map(spaceKey), ...beside.map((a) => a.key)]
  const seats = new Map<string, number>([...map.spaces.flatMap((s) => (s.kind === 'home' ? [[spaceKey(s), s.seat] as const] : [])), ...beside.map((a) => [a.key, a.seat] as const)])
  const homeSeat = (key: string | null) => (key === null ? undefined : seats.get(key))
  const partners = (selected: string | null) => (worm: string) => keys.filter((key) => key !== selected && find(key)?.worm.includes(worm)).map((key) => find(key)!)
  return { find, keys, partners, homeSeat }
}

export type ListedTile = { tile: Tile; key: string | null; seat: number | undefined }

export function tilesOn(map: GameMap, expansions: readonly Expansion[]): ListedTile[] {
  const { find, keys, homeSeat } = systemsOn(map, expansions)
  const listed = keys.flatMap((key): ListedTile[] => {
    const tile = find(key)
    return tile ? [{ tile, key: tile.type === 'hyperlane' ? null : key, seat: homeSeat(key) }] : []
  })
  return listed.sort((a, b) => a.tile.id.localeCompare(b.tile.id, 'en', { numeric: true }))
}

export const isOutside = (expansions: readonly Expansion[]) => (id: string) => ![...expansions, 'base'].includes(tileById.get(id)!.expansion)

export function countOutside({ spaces, tiles }: Pick<GameMap, 'spaces' | 'tiles'>, expansions: readonly Expansion[]) {
  const outside = isOutside(expansions)
  return { systems: Object.values(tiles).filter(outside).length, lanes: spaces.filter((s) => s.kind === 'lane' && outside(s.tile)).length }
}

export function borders(map: GameMap, colouring: Colouring, selected: string | null, seats?: readonly MapSeat[], placers: Readonly<Record<string, number>> = {}): Border[] {
  if (colouring === 'placer') return Object.entries(placers).map(([key, seat]) => ({ key, colours: [{ colour: colourOf(seats, seat), towards: null }], seats: [seat] }))
  if (colouring === 'none') return []
  const near = neighbours(map.spaces)
  if (colouring === 'home') {
    const homes = new Map(map.spaces.flatMap((s) => (s.kind === 'home' ? [[s.seat, middle(s)] as const] : [])))
    return [...nearestSeats(map.spaces, near)].filter(([, nearest]) => nearest.length).map(([key, nearest]) => ({
      key,
      colours: nearest.map((seat) => ({ colour: colourOf(seats, seat), towards: homes.get(seat)! })),
      seats: nearest,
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
