import { Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, FormGroup, FormLabel, Stack, Typography } from '@mui/material'
import { copy } from '../copy.ts'
import { optional } from '../../worker/map/link.ts'
import { NumberField } from './NumberField.tsx'
import type { Working } from './useMapEditor.ts'

const words = copy.map.option
const toggled = <T,>(list: readonly T[], item: T) => (list.includes(item) ? list.filter((i) => i !== item) : [...list, item])
const pair = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, alignItems: 'start' }

export function MapOptions({ now, fixed = false, onChange, onClose }: { now: Working; fixed?: boolean; onChange: (update: (now: Working) => Working) => void; onClose: () => void }) {
  const option = (change: Partial<Working['options']>) => onChange((w) => (Object.entries(change).every(([key, value]) => w.options[key as keyof Working['options']] === value) ? w : { ...w, options: { ...w.options, ...change } }))
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="map-options">
      <DialogTitle id="map-options">{copy.map.options}</DialogTitle>
      <DialogContent>
        <Stack sx={{ gap: 2 }}>
          {!fixed && <FormGroup>
            <FormLabel>{words.expansions}</FormLabel>
            {optional.map((id) => (
              <FormControlLabel key={id} label={copy.expansions[id]} control={<Checkbox checked={now.expansions.includes(id)} onChange={() => onChange((w) => ({ ...w, expansions: toggled(w.expansions, id) }))} />} />
            ))}
            <Typography variant="caption" color="text.secondary">{words.always}</Typography>
          </FormGroup>}
          <Stack sx={{ gap: 2 }}>
            <FormLabel>{words.dealing}</FormLabel>
            <FormControlLabel label={words.pairs} control={<Checkbox checked={now.options.pairs} onChange={() => option({ pairs: !now.options.pairs })} />} />
            <Box sx={pair}>
              <NumberField label={words.minAlpha} value={now.options.minAlpha} blank={0} most={20} onCommit={(next) => option({ minAlpha: next ?? 0 })} />
              <NumberField label={words.minBeta} value={now.options.minBeta} blank={0} most={20} onCommit={(next) => option({ minBeta: next ?? 0 })} />
              <NumberField label={words.minLegendary} value={now.options.minLegendary} blank={0} most={20} onCommit={(next) => option({ minLegendary: next ?? 0, ...(now.options.maxLegendary !== null && (next ?? 0) > now.options.maxLegendary ? { maxLegendary: next } : {}) })} />
              <NumberField label={words.legendary} help={words.noLimit} value={now.options.maxLegendary} blank={null} most={20} onCommit={(next) => option({ maxLegendary: next, ...(next !== null && next < now.options.minLegendary ? { minLegendary: next } : {}) })} />
            </Box>
            <NumberField label={words.red} help={words.redHelp} value={Math.round(now.options.redShare * 100)} blank={0} most={100} onCommit={(next) => option({ redShare: (next ?? 0) / 100 })} />
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>{words.done}</Button></DialogActions>
    </Dialog>
  )
}
