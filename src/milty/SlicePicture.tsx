import { Box, ButtonBase } from '@mui/material'
import { tileById } from '../../worker/map/tiles.ts'
import { type Style, styleSlots } from '../../worker/milty/styles.ts'
import { copy } from '../copy.ts'
import { systemLabel } from '../map/labels.ts'
import { hexPoints } from '../map/scene.ts'
import { SystemTile } from '../map/SystemTile.tsx'

const AT = [[-1, 0], [0, -1], [1, -1], [-1, -1], [0, -2]] as const
const half = Math.sqrt(3) / 4
const HEX = 'polygon(25.8% 1.7%, 74.2% 1.7%, 98.3% 50%, 74.2% 98.3%, 25.8% 98.3%, 1.7% 50%)'
const across = 2.5
const place = ([q, r]: readonly [number, number]) => ({ x: 0.75 * q, y: 2 * half * (r + q / 2) })
const at = (x: number, y: number, top: number, down: number) => ({ left: `${((x + 1.25 - 0.5) / across) * 100}%`, top: `${((y - top) / down) * 100}%`, width: `${100 / across}%` })

export function SlicePicture({ tiles, style, width, onSystem }: { tiles: readonly string[]; style: Style; width: number; onSystem?: (tile: string) => void }) {
  const slots = styleSlots[style].map((slot) => place(AT[slot]!))
  const top = Math.min(0, ...slots.map((s) => s.y))
  const down = 2 * half - top
  return (
    <Box sx={{ position: 'relative', width: '100%', maxWidth: width, alignSelf: 'center', aspectRatio: `${across} / ${down}` }}>
      <Box sx={{ position: 'absolute', ...at(0, 0, top, down), aspectRatio: '200 / 173.2', display: 'grid', placeItems: 'center' }}>
        <Box component="svg" viewBox="-100 -86.6 200 173.2" sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }} aria-hidden>
          <polygon points={hexPoints} fill="none" stroke="currentColor" strokeWidth={3} strokeDasharray="8 6" opacity={0.6} transform="scale(0.94)" />
        </Box>
        <Box component="span" sx={{ position: 'relative', fontSize: '0.75rem', color: 'text.secondary' }}>{copy.milty.home}</Box>
      </Box>
      {tiles.map((id, i) => {
        const { x, y } = slots[i]!
        const tile = tileById.get(id)
        const drawn = <SystemTile id={id} size="map" />
        return (
          <Box key={id} sx={{ position: 'absolute', ...at(x, y, top, down) }}>
            {onSystem && tile ? (
              <ButtonBase aria-label={systemLabel(tile)} onClick={() => onSystem(id)} sx={{ display: 'block', width: '100%', clipPath: HEX, '&:focus-visible::after': { content: '""', position: 'absolute', inset: 0, bgcolor: 'primary.main', opacity: 0.35 } }}>
                {drawn}
              </ButtonBase>
            ) : drawn}
          </Box>
        )
      })}
    </Box>
  )
}
