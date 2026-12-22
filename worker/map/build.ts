import { type Chance, shuffle } from '../draft/model.ts'
import { usualRedShare } from './deal.ts'
import { movesFrom, type Neighbours } from './moves.ts'
import { type Space, spaceKey } from './spaces.ts'
import { drawableFrom, type Expansion, homeOf, tileById, tiles } from './tiles.ts'
import { clash } from './value.ts'

type Share = { blue: number; red: number }

const rulebook: Record<string, [each: Share, extra: Share]> = {
  '3:24': [{ blue: 6, red: 2 }, { blue: 0, red: 0 }],
  '4:32': [{ blue: 5, red: 3 }, { blue: 0, red: 0 }],
  '5:31': [{ blue: 4, red: 2 }, { blue: 0, red: 1 }],
  '6:54': [{ blue: 6, red: 3 }, { blue: 0, red: 0 }],
  '7:47': [{ blue: 4, red: 2 }, { blue: 3, red: 2 }],
  '8:52': [{ blue: 4, red: 2 }, { blue: 2, red: 2 }],
}

const split = (count: number, players: number): Share => {
  const red = Math.round(count * usualRedShare(players))
  return { blue: count - red, red }
}

export function sharesFor(players: number, systems: number): { each: Share; extra: Share } {
  const [each, extra] = rulebook[`${players}:${systems}`] ?? [split(Math.floor(systems / players), players), split(systems % players, players)]
  return { each, extra }
}

export const enoughTiles = (systems: number, expansions: readonly Expansion[]) => drawableFrom(expansions).length >= systems

export function dealHands(players: number, systems: number, expansions: readonly Expansion[], chance: Chance): { hands: string[][]; extras: string[] } {
  const pool = shuffle(drawableFrom(expansions), chance)
  const left = { blue: pool.filter((t) => t.type === 'blue'), red: pool.filter((t) => t.type === 'red') }
  const draw = (colour: keyof Share) => (left[colour].pop() ?? left[colour === 'blue' ? 'red' : 'blue'].pop())!.id
  const { each, extra } = sharesFor(players, systems)
  const colours = ({ blue, red }: Share) => [...Array<'blue'>(blue).fill('blue'), ...Array<'red'>(red).fill('red')]
  const hands: string[][] = Array.from({ length: players }, () => [])
  for (const colour of colours(each)) for (const hand of hands) hand.push(draw(colour))
  return { hands, extras: shuffle(colours(extra), chance).map(draw) }
}

export function rings(spaces: readonly Space[], near: Neighbours): string[][] {
  const homes = new Set(spaces.filter((s) => s.kind === 'home').map(spaceKey))
  const moves = movesFrom(near, '0,0', homes)
  const found = new Map<number, string[]>()
  for (const space of spaces) {
    if (space.kind !== 'system') continue
    const ring = moves.get(spaceKey(space)) ?? Infinity
    found.set(ring, [...(found.get(ring) ?? []), spaceKey(space)])
  }
  return [...found].sort(([a], [b]) => a - b).map(([, keys]) => keys)
}

export const openSpaces = (ringed: readonly string[][], filled: Readonly<Record<string, string>>): string[] =>
  ringed.map((ring) => ring.filter((key) => !filled[key])).find((ring) => ring.length) ?? []

export type Turn = { seat: number; hand: number | null; loop: number }

export function turnAt(position: number, extras: number, players: number, speaker: number, passed: boolean): Turn {
  if (position < extras) return { seat: speaker, hand: null, loop: 0 }
  const turn = position - extras
  const loop = Math.floor(turn / players)
  const step = turn % players
  const seat = (speaker + (loop % 2 ? players - 1 - step : step)) % players
  return { seat, hand: handHeldBy(seat, loop, players, passed), loop }
}

export const handHeldBy = (seat: number, loop: number, players: number, passed: boolean) => (passed ? (((seat - loop) % players) + players) % players : seat)

export type Offer = { tile: string; key: string }

export function offers(held: readonly string[], open: readonly string[], around: Readonly<Record<string, string>>, near: Neighbours): Offer[] {
  const all = held.flatMap((tile) => open.map((key) => ({ tile, key })))
  const legal = all.filter(({ tile, key }) => (near.get(key) ?? []).every((other) => !around[other] || !clash(tile, around[other]!)))
  return legal.length ? legal : all
}

const likeness = (id: string) => {
  const tile = tileById.get(id)!
  return tile.planets.length ? id : [...tile.worm, '', ...tile.anom].join()
}
export const isForced = (choices: readonly Offer[]) => new Set(choices.map(({ tile, key }) => `${likeness(tile)} ${key}`)).size === 1

export function homeSystemWithPlanetsOf(factionId: string) {
  const own = tiles.filter((t) => t.faction === factionId)
  return own.find((t) => t.planets.length > 0) ?? own[0]
}

export const homeTileOf = (factionId: string): string | undefined => {
  const tile = tiles.find((t) => t.faction === factionId)
  return tile && homeOf(tile.id)
}
