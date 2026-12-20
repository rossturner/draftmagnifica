import { Box } from '@mui/material'
import { type Space, spaceKey } from '../../worker/map/spaces.ts'
import { tileById } from '../../worker/map/tiles.ts'
import { playerColours } from '../theme.ts'
import { laneLine } from './overlay.ts'
import { extent, hexPoints, middle, seatColours, seatEdge } from './scene.ts'

const systemFill: Record<string, string> = { blue: '#3f62a8', red: '#8c3a44' }

export function BoardThumb({ spaces, tiles = {} }: { spaces: readonly Space[]; tiles?: Record<string, string> }) {
  const { left, right, top, bottom } = extent(spaces.map(middle))
  const fill = (space: Space) => (space.kind === 'home' ? seatColours[space.seat % 9] : space.kind === 'rex' ? '#e9edf5' : space.kind === 'lane' ? '#131a2c' : systemFill[tileById.get(tiles[spaceKey(space)] ?? '')?.type ?? ''] ?? '#22304f')
  return (
    <Box component="svg" aria-hidden viewBox={`${left} ${top} ${right - left} ${bottom - top}`} sx={{ display: 'block', width: '100%', height: 180, p: 1, bgcolor: '#070910' }}>
      {spaces.map((space) => {
        const [x, y] = middle(space)
        return <polygon key={spaceKey(space)} points={hexPoints} transform={`translate(${x} ${y}) scale(.93)`} fill={fill(space)} stroke={space.kind === 'home' && fill(space) === playerColours.black ? seatEdge(fill(space)) : undefined} strokeWidth={10} />
      })}
      {spaces.map((space) => {
        if (space.kind !== 'lane') return null
        const [x, y] = middle(space)
        return (
          <g key={spaceKey(space)} data-lanes={space.tile} transform={`translate(${x} ${y}) rotate(${space.turn * 60}) translate(-100 -86.6)`}>
            {tileById.get(space.tile)!.lanes!.map(([a, b]) => <path key={`${a}-${b}`} d={laneLine(a!, b!)} fill="none" stroke="#6CC7E6" strokeWidth={13} strokeLinecap="round" />)}
          </g>
        )
      })}
    </Box>
  )
}
