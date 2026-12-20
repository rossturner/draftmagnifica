import type { Board } from './boards.ts'
import { type DealOptions, usualRedShare } from './deal.ts'
import type { GameMap } from './spaces.ts'
import { expansionsOf, readMap, writeMap } from './strings.ts'
import { type Expansion, homeOf, tileById } from './tiles.ts'
import { usualWeights, weightNames, type Weights } from './value.ts'

export type Shared = { map: GameMap; expansions: Expansion[]; weights: Weights; name?: string | undefined }

export type Options = Omit<DealOptions, 'expansions'>
export type Saved = Shared & { locked: string[]; options: Options }

export const optional: Expansion[] = ['pok', 'te', 'ds', 'us']
export const chosenExpansions = (given: readonly Expansion[]): Expansion[] => optional.filter((e) => given.includes(e))
const list = (text: string | null) => (text ? text.split(',') : [])

export const WORTH_LIMIT = 20
export const NAME_LIMIT = 60
export const tidyName = (text: string | null) => text?.trim().slice(0, NAME_LIMIT).trim() || undefined
export const changedWeights = (weights: Weights) => weightNames.filter((name) => weights[name] !== usualWeights[name])

function readWeights(text: string | null): Weights {
  const weights = { ...usualWeights }
  for (const part of list(text)) {
    const [name, number] = part.split(':')
    const found = weightNames.find((n) => n === name)
    const worth = number ? Number(number) : NaN
    if (found && Math.abs(worth) <= WORTH_LIMIT) weights[found] = worth
  }
  return weights
}

export function writeLink({ map, expansions, weights, name }: Shared): string {
  const seats = map.spaces.filter((s) => s.kind === 'home').length
  const changed = changedWeights(weights)
  const homes = Array.from({ length: seats }, (_, seat) => map.homes[seat] ?? '').join(',')
  return [
    `?spaces=${writeMap(map)}`,
    `sets=${chosenExpansions(expansions).join(',')}`,
    ...(/\d/.test(homes) ? [`homes=${homes}`] : []),
    ...(name ? [new URLSearchParams({ name }).toString()] : []),
    ...(changed.length ? [`worth=${changed.map((name) => `${name}:${weights[name]}`).join(',')}`] : []),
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
  return { map: { ...read.map, homes }, expansions: chosenExpansions(sets as Expansion[]), weights: readWeights(params.get('worth')), name: tidyName(params.get('name')) }
}

export const usualOptions = (map: GameMap): Options => ({
  pairs: true, redShare: usualRedShare(map.spaces.filter((s) => s.kind === 'home').length), minAlpha: 2, minBeta: 2, minLegendary: 0, maxLegendary: null,
})

const OPTION_LIMIT = 20

export function writeSaved({ locked, options, ...shared }: Saved): string {
  const { pairs, redShare, minAlpha, minBeta, minLegendary, maxLegendary } = options
  const held = locked.filter((key) => shared.map.tiles[key]).sort()
  return [
    writeLink(shared),
    `deal=${[Number(pairs), redShare, minAlpha, minBeta, minLegendary, maxLegendary ?? ''].join(',')}`,
    ...(held.length ? [`locked=${held.join(';')}`] : []),
  ].join('&')
}

export function startingLink(board: Board): string {
  const start = starting(board)
  return writeSaved({ ...start, locked: [], options: usualOptions(start.map) })
}

export function readSaved(search: string): Saved | null {
  const shared = readLink(search)
  if (!shared) return null
  const params = new URLSearchParams(search)
  const locked = (params.get('locked') ?? '').split(';').filter((key) => shared.map.tiles[key])
  return { ...shared, locked: [...new Set(locked)].sort(), options: readOptions(params.get('deal')) ?? usualOptions(shared.map) }
}

function readOptions(text: string | null): Options | null {
  const parts = list(text)
  if (parts.length !== 6) return null
  const [pairs, redShare, minAlpha, minBeta, minLegendary] = parts.map(Number) as [number, number, number, number, number]
  const maxLegendary = parts[5] === '' ? null : Number(parts[5])
  const counts = [minAlpha, minBeta, minLegendary, maxLegendary ?? 0]
  if (!(redShare >= 0 && redShare <= 1) || !counts.every((n) => Number.isInteger(n) && n >= 0 && n <= OPTION_LIMIT)) return null
  return { pairs: pairs === 1, redShare, minAlpha, minBeta, minLegendary, maxLegendary }
}

export function pastedSearch(text: string): string | null {
  const at = text.trim().match(/\?[^\s#]*/)?.[0]
  return at && new URLSearchParams(at).has('spaces') ? at : null
}

export function starting(board: Board): Shared {
  const map: GameMap = { spaces: board.spaces, tiles: {}, homes: {} }
  return { map, expansions: chosenExpansions(['pok', 'te', ...expansionsOf(map)]), weights: usualWeights }
}
