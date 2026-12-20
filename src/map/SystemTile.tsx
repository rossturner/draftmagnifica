import { Box } from '@mui/material'
import { useMemo } from 'react'
import { tileById } from '../../worker/map/tiles.ts'
import { systemLabel } from './labels.ts'
import { layout } from './layout.ts'
import { tileSVG } from './overlay.ts'

export function SystemTile({ id, size = 'full' }: { id: string; size?: 'full' | 'map' }) {
  const tile = tileById.get(id)
  const drawing = useMemo(() => (tile ? tileSVG(tile, layout(tile), size === 'map') : ''), [tile, size])
  if (!tile) return null
  return (
    <Box
      role="img"
      aria-label={systemLabel(tile)}
      sx={{ aspectRatio: '200 / 173.2', '& svg': { display: 'block', width: '100%', height: '100%', overflow: 'visible' } }}
      dangerouslySetInnerHTML={{ __html: drawing }}
    />
  )
}
