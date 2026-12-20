import type { Tile } from '../../worker/map/tiles.ts'
import { copy } from '../copy.ts'

const words = copy.tile
const features = (tile: Tile) => [...tile.worm.map((w) => words.wormhole(w)), ...tile.anom.map((a) => words.anomalies[a] ?? a)]

export function systemName(tile: Tile): { name: string; note: string } {
  const found = words.capital(words.joined(features(tile)))
  if (!tile.planets.length) return { name: found || words.empty, note: '' }
  return { name: words.joined(tile.planets.map((p) => p.name)), note: found }
}

export function systemLabel(tile: Tile, named = false): string {
  if (tile.type === 'hyperlane') return named ? words.hyperlaneOnly : words.hyperlane(tile.id)
  if (!named) return words.system(tile.id, [...tile.planets.map((p) => p.name), ...features(tile)])
  const { name, note } = systemName(tile)
  return note ? `${name}, ${words.uncapital(note)}` : name
}
