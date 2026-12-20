import type { Tile } from '../../worker/map/tiles.ts'
import { copy } from '../copy.ts'

function contents(tile: Tile) {
  const words = copy.tile
  return [...tile.planets.map((p) => p.name), ...tile.worm.map((w) => words.wormhole(w)), ...tile.anom.map((a) => words.anomalies[a] ?? a)]
}

export const systemLabel = (tile: Tile) => (tile.type === 'hyperlane' ? copy.tile.hyperlane(tile.id) : copy.tile.system(tile.id, contents(tile)))
