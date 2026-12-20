import { tileById, tiles } from './tiles.ts'

export type At = { q: number; r: number }
export type Space = At & ({ kind: 'rex' | 'system' } | { kind: 'home'; seat: number } | { kind: 'lane'; tile: string; turn: number })
export type GameMap = { spaces: Space[]; tiles: Record<string, string>; homes: Record<number, string> }

export const spaceKey = (at: At) => `${at.q},${at.r}`
export const EDGES: readonly At[] = [{ q: 0, r: -1 }, { q: 1, r: -1 }, { q: 1, r: 0 }, { q: 0, r: 1 }, { q: -1, r: 1 }, { q: -1, r: 0 }]
const WALK: readonly At[] = [{ q: 1, r: 0 }, { q: 0, r: 1 }, { q: -1, r: 1 }, { q: -1, r: 0 }, { q: 0, r: -1 }, { q: 1, r: -1 }]

export const ringOf = ({ q, r }: At) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r))

export function ringOrder(rings: number): At[] {
  const order: At[] = []
  for (let ring = 1; ring <= rings; ring++) {
    let q = 0
    let r = -ring
    for (const step of WALK) {
      for (let i = 0; i < ring; i++) {
        order.push({ q, r })
        q += step.q
        r += step.r
      }
    }
  }
  return order
}

export const clockwise = ({ q, r }: At) => (Math.atan2(1.5 * q, -Math.sqrt(3) * (r + q / 2)) + 2 * Math.PI) % (2 * Math.PI)

export const turned = (lanes: readonly number[][], turn: number) => lanes.map((lane) => lane.map((edge) => (edge + turn) % 6))

const pattern = (lanes: readonly number[][]) => lanes.map((lane) => [...lane].sort().join('')).sort().join(' ')

export function sameLanes(tile: string, turn: number): { tile: string; turn: number }[] {
  const wanted = pattern(turned(tileById.get(tile)!.lanes!, turn))
  return tiles.flatMap((t) => {
    if (!t.lanes) return []
    const at = [0, 1, 2, 3, 4, 5].find((n) => pattern(turned(t.lanes!, n)) === wanted)
    return at === undefined ? [] : [{ tile: t.id, turn: at }]
  })
}

const printed = (side: string) => side.slice(0, -1)

export function fitPrintedLanes(spaces: readonly Space[]): { spaces: Space[]; buildable: boolean } {
  const lanes = spaces.filter((s) => s.kind === 'lane')
  const options = lanes.map((s) => [{ tile: s.tile, turn: s.turn }, ...sameLanes(s.tile, s.turn).filter((o) => o.tile !== s.tile)])
  const holder = new Map<string, number>()
  const chosen: ({ tile: string; turn: number } | undefined)[] = lanes.map(() => undefined)
  const claim = (i: number, seen: Set<string>): boolean => {
    for (const option of options[i]!) {
      const number = printed(option.tile)
      if (seen.has(number)) continue
      seen.add(number)
      const other = holder.get(number)
      if (other !== undefined && !claim(other, seen)) continue
      holder.set(number, i)
      chosen[i] = option
      return true
    }
    return false
  }
  const buildable = lanes.map((_, i) => claim(i, new Set())).every(Boolean)
  if (!buildable) return { spaces: [...spaces], buildable }
  const byKey = new Map(lanes.map((s, i) => [spaceKey(s), chosen[i]!]))
  return { spaces: spaces.map((s) => (s.kind === 'lane' ? { ...s, ...byKey.get(spaceKey(s))! } : s)), buildable }
}

export function seatHomes(spaces: readonly Space[]): Space[] {
  const order = spaces.filter((s) => s.kind === 'home').sort((a, b) => clockwise(a) - clockwise(b)).map(spaceKey)
  return spaces.map((s) => (s.kind === 'home' ? { ...s, seat: order.indexOf(spaceKey(s)) } : s))
}
