import { Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography, useMediaQuery, useTheme } from '@mui/material'
import { useState } from 'react'
import { drawable, type Expansion, type Tile, tiles } from '../../worker/map/tiles.ts'
import { copy } from '../copy.ts'
import { SystemTile } from './SystemTile.tsx'

const words = copy.map.picker
const filters = {
  all: () => true,
  blue: (t: Tile) => t.type === 'blue',
  red: (t: Tile) => t.type === 'red',
  wormhole: (t: Tile) => t.worm.length > 0,
  legendary: (t: Tile) => t.planets.some((p) => p.leg),
}
type Filter = keyof typeof filters

export function TilePicker({ expansions, used, onPick, onClose }: { expansions: readonly Expansion[]; used: readonly string[]; onPick: (tile: string) => void; onClose: () => void }) {
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [from, setFrom] = useState<Expansion | ''>('')
  const phone = useMediaQuery(useTheme().breakpoints.down('sm'))
  const wanted = search.trim().toLowerCase()
  const shown = tiles.filter((t) =>
    drawable(t) && (t.expansion === 'base' || expansions.includes(t.expansion)) && (!from || t.expansion === from) && filters[filter](t) &&
    (!wanted || t.id === wanted || t.planets.some((p) => p.name.toLowerCase().includes(wanted))))
  return (
    <Dialog open onClose={onClose} fullScreen={phone} fullWidth maxWidth="md" aria-labelledby="tile-picker">
      <DialogTitle id="tile-picker">{words.title}</DialogTitle>
      <DialogContent>
        <Stack sx={{ gap: 1.5, pt: 1 }}>
          <TextField size="small" label={words.search} value={search} onChange={(event) => setSearch(event.target.value)} />
          <TextField select size="small" label={words.expansion} value={from} onChange={(event) => setFrom(event.target.value as Expansion | '')} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}>
            <MenuItem value="">{words.anyExpansion}</MenuItem>
            {(['base', ...expansions] as const).filter((id) => tiles.some((t) => drawable(t) && t.expansion === id)).map((id) => <MenuItem key={id} value={id}>{copy.expansions[id]}</MenuItem>)}
          </TextField>
          <ToggleButtonGroup exclusive size="small" aria-label={words.kind} value={filter} onChange={(_, next: Filter | null) => next && setFilter(next)} sx={{ flexWrap: 'wrap' }}>
            {(Object.keys(filters) as Filter[]).map((f) => <ToggleButton key={f} value={f}>{words[f]}</ToggleButton>)}
          </ToggleButtonGroup>
          {!shown.length && <Typography color="text.secondary">{words.none}</Typography>}
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 1 }}>
            {shown.map((t) => {
              const taken = used.includes(t.id)
              return (
                <ButtonBase key={t.id} disabled={taken} onClick={() => onPick(t.id)} sx={{ display: 'block', opacity: taken ? 0.35 : 1, borderRadius: 1 }}>
                  <SystemTile id={t.id} size="map" />
                  <Typography variant="caption">{taken ? `${t.id}. ${words.used}` : t.id}</Typography>
                </ButtonBase>
              )
            })}
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>{words.cancel}</Button></DialogActions>
    </Dialog>
  )
}
