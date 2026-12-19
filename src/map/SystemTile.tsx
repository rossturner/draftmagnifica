import { Box } from '@mui/material'
import { useMemo } from 'react'
import { tileById, type Tile } from '../../worker/map/tiles.ts'
import { copy } from '../copy.ts'
import { layout } from './layout.ts'
import { tileSVG } from './overlay.ts'

function contents(tile: Tile) {
  const words = copy.tile
  return [...tile.planets.map((p) => p.name), ...tile.worm.map((w) => words.wormhole(w)), ...tile.anom.map((a) => words.anomalies[a] ?? a)]
}

export function SystemTile({ id, size = 'full' }: { id: string; size?: 'full' | 'map' }) {
  const tile = tileById.get(id)
  const drawing = useMemo(() => (tile ? tileSVG(tile, layout(tile), size === 'map') : ''), [tile, size])
  if (!tile) return null
  const label = tile.type === 'hyperlane' ? copy.tile.hyperlane(id) : copy.tile.system(id, contents(tile))
  return (
    <Box
      role="img"
      aria-label={label}
      sx={{ aspectRatio: '200 / 173.2', '& svg': { display: 'block', width: '100%', height: '100%', overflow: 'visible' } }}
      dangerouslySetInnerHTML={{ __html: drawing }}
    />
  )
}
