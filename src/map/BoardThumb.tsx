import { Box } from '@mui/material'
import { type Space, spaceKey } from '../../worker/map/spaces.ts'
import { extent, hexPoints, middle, seatColours } from './scene.ts'

export function BoardThumb({ spaces }: { spaces: readonly Space[] }) {
  const { left, right, top, bottom } = extent(spaces.map(middle))
  const fill = (space: Space) => (space.kind === 'home' ? seatColours[space.seat % 9] : space.kind === 'rex' ? '#e9edf5' : space.kind === 'lane' ? '#5b3f8c' : '#22304f')
  return (
    <Box component="svg" aria-hidden viewBox={`${left} ${top} ${right - left} ${bottom - top}`} sx={{ display: 'block', width: '100%', height: 180, p: 1, bgcolor: '#070910' }}>
      {spaces.map((space) => {
        const [x, y] = middle(space)
        return <polygon key={spaceKey(space)} points={hexPoints} transform={`translate(${x} ${y}) scale(.93)`} fill={fill(space)} />
      })}
    </Box>
  )
}
