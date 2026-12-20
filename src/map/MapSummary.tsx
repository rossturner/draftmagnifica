import { CardContent, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { boardOf } from '../../worker/map/boards.ts'
import type { GameMap } from '../../worker/map/spaces.ts'
import { copy } from '../copy.ts'
import { BoardThumb } from './BoardThumb.tsx'

export function MapSummary({ map, name, layoutOnly = false, heading = 'h2', children }: { map: GameMap; name: string | undefined; layoutOnly?: boolean; heading?: 'h2' | 'h3'; children?: ReactNode }) {
  const board = boardOf(map.spaces)
  return (
    <>
      <BoardThumb spaces={map.spaces} tiles={layoutOnly ? {} : map.tiles} />
      <CardContent>
        <Typography component={heading} sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{name}</Typography>
        <Typography variant="body2" color="text.secondary">{board ? copy.boards.name(board) : copy.boards.custom(map.spaces.filter((s) => s.kind === 'home').length)}</Typography>
        {children}
      </CardContent>
    </>
  )
}
