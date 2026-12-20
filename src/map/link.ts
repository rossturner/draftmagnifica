import { boardBySlug } from '../../worker/map/boards.ts'
import type { GameMap } from '../../worker/map/spaces.ts'
import { expansionsOf, readMap, writeMap } from '../../worker/map/strings.ts'
import { type Expansion, homeOf, tileById } from '../../worker/map/tiles.ts'
import { type Ingredient, ingredients } from '../../worker/map/value.ts'

export type Shared = { map: GameMap; expansions: Expansion[]; off: Ingredient[] }

export const optional: Expansion[] = ['pok', 'te', 'us']
export const chosenExpansions = (given: readonly Expansion[]): Expansion[] => optional.filter((e) => given.includes(e))
const list = (text: string | null) => (text ? text.split(',') : [])

export function writeLink({ map, expansions, off }: Shared): string {
  const seats = map.spaces.filter((s) => s.kind === 'home').length
  const homes = Array.from({ length: seats }, (_, seat) => map.homes[seat] ?? '').join(',')
  return [
    `?spaces=${writeMap(map)}`,
    `sets=${chosenExpansions(expansions).join(',')}`,
    ...(/\d/.test(homes) ? [`homes=${homes}`] : []),
    ...(off.length ? [`off=${ingredients.filter((i) => off.includes(i)).join(',')}`] : []),
  ].join('&')
}

export function readLink(search: string): Shared | null {
  const params = new URLSearchParams(search)
  const read = readMap(params.get('spaces') ?? '')
  if (!read || read.unread.length) return null
  const given = { ...read.map.homes }
  list(params.get('homes')).forEach((id, seat) => {
    if (tileById.get(id)?.faction) given[seat] = homeOf(id)
  })
  const homes: Record<number, string> = {}
  for (const seat of Object.keys(given).map(Number).sort((a, b) => a - b)) {
    if (!Object.values(homes).includes(given[seat]!)) homes[seat] = given[seat]!
  }
  const sets = params.has('sets') ? list(params.get('sets')) : expansionsOf(read.map)
  return { map: { ...read.map, homes }, expansions: chosenExpansions(sets as Expansion[]), off: ingredients.filter((i) => list(params.get('off')).includes(i)) }
}

export function starting(slug: string | null): Shared {
  const board = boardBySlug.get(slug ?? '') ?? boardBySlug.get('6-standard')!
  const map: GameMap = { spaces: board.spaces, tiles: {}, homes: {} }
  return { map, expansions: chosenExpansions(['pok', ...expansionsOf(map)]), off: [] }
}
