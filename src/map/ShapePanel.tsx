import { Box, Button, ButtonBase, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { useMemo } from 'react'
import { addRing, laneKinds, lanesLeft, removeRing } from '../../worker/map/reshape.ts'
import type { GameMap } from '../../worker/map/spaces.ts'
import { copy } from '../copy.ts'
import { LayoutFacts } from './LayoutFacts.tsx'
import { SystemTile } from './SystemTile.tsx'

const words = copy.map.shape
const tools = ['system', 'home', 'lane', 'remove'] as const
export type Tool = { kind: (typeof tools)[number]; lane: string }

export function ShapePanel({ map, tool, moving, onTool, onChange }: { map: GameMap; tool: Tool; moving: boolean; onTool: (next: Tool) => void; onChange: (update: (map: GameMap) => GameMap) => void }) {
  const { spaces } = map
  const left = useMemo(() => new Map(laneKinds.map(({ tile }) => [tile, lanesLeft(spaces, tile)])), [spaces])
  const seats = spaces.filter((s) => s.kind === 'home').length
  return (
    <Stack spacing={1.5}>
      <Typography variant="h6" component="h2">{words.title}</Typography>
      <Typography variant="body2" color="text.secondary">{words.help}</Typography>
      <ToggleButtonGroup exclusive size="small" aria-label={words.place} value={tool.kind} onChange={(_, kind: Tool['kind'] | null) => kind && onTool({ ...tool, kind })} sx={{ flexWrap: 'wrap' }}>
        {tools.map((kind) => <ToggleButton key={kind} value={kind}>{words.tool[kind]}</ToggleButton>)}
      </ToggleButtonGroup>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
        <Button size="small" variant="outlined" disabled={addRing(map) === map} onClick={() => onChange(addRing)}>{words.addRing}</Button>
        <Button size="small" variant="outlined" disabled={removeRing(map) === map} onClick={() => onChange(removeRing)}>{words.removeRing}</Button>
      </Stack>
      <Box>
        <Typography variant="body2">{words.players(seats)}</Typography>
        <LayoutFacts spaces={spaces} />
      </Box>
      {tool.kind === 'home' && <Typography variant="body2" role="status">{moving ? words.moving : words.move}</Typography>}
      {tool.kind === 'lane' && (
        <>
          <Typography variant="body2">{words.turn}</Typography>
          <Box role="group" aria-label={words.lanes} sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))', gap: 1 }}>
            {laneKinds.map(({ tile }) => (
              <ButtonBase
                key={tile}
                aria-label={words.lane(tile, left.get(tile)!)}
                aria-pressed={tile === tool.lane}
                onClick={() => onTool({ ...tool, lane: tile })}
                sx={{ display: 'block', p: 0.5, borderRadius: 1, outline: tile === tool.lane ? 2 : 0, outlineStyle: 'solid', outlineColor: 'primary.main', opacity: left.get(tile) ? 1 : 0.4 }}
              >
                <SystemTile id={tile} size="map" />
                <Typography variant="caption">{words.left(left.get(tile)!)}</Typography>
              </ButtonBase>
            ))}
          </Box>
        </>
      )}
    </Stack>
  )
}
