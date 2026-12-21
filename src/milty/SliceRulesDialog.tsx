import { Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack, TextField, Typography } from '@mui/material'
import { useId, useState } from 'react'
import type { SliceRules } from '../../worker/milty/rules.ts'
import { type Style, usualRulesFor } from '../../worker/milty/styles.ts'
import { copy } from '../copy.ts'

const r = copy.milty.rules

function NumberField({ label, value, onChange, step = 1 }: { label: string; value: number; onChange: (value: number) => void; step?: number }) {
  return <TextField size="small" type="number" label={label} value={value} onChange={(event) => onChange(Number(event.target.value))} slotProps={{ htmlInput: { step, min: 0 } }} sx={{ width: 104 }} />
}

export function SliceRulesDialog({ style, pasted = false, rules, error, onSave, onClose }: { style: Style; pasted?: boolean; rules: SliceRules; error?: string; onSave: (rules: SliceRules) => void; onClose: () => void }) {
  const [edited, setEdited] = useState(rules)
  const title = useId()
  const set = (changes: Partial<SliceRules>) => setEdited((now) => ({ ...now, ...changes }))
  const row = (label: string, field: keyof SliceRules) => (
    <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
      <Typography>{label}</Typography>
      <NumberField label={r.atLeast} value={edited[field]} onChange={(value) => set({ [field]: value })} />
    </Stack>
  )
  return (
    <Dialog open onClose={onClose} aria-labelledby={title} fullWidth maxWidth="sm">
      <DialogTitle id={title}>{r.title}</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ pt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          {!pasted && (
            <>
              <Typography variant="subtitle2" component="h3">{r.each}</Typography>
              <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                <Typography>{r.value}</Typography>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <NumberField label={r.from} step={0.5} value={edited.minValue} onChange={(minValue) => set({ minValue })} />
                  <NumberField label={r.to} step={0.5} value={edited.maxValue} onChange={(maxValue) => set({ maxValue })} />
                </Box>
              </Stack>
              {row(r.resources, 'minResources')}
              {row(r.influence, 'minInfluence')}
              <FormControlLabel control={<Checkbox checked={edited.minOpen > 0} onChange={(event) => set({ minOpen: event.target.checked ? 2 : 0 })} />} label={r.open} />
            </>
          )}
          {style !== 'nucleus' && (
            <>
              <Typography variant="subtitle2" component="h3">{r.all}</Typography>
              {row(r.alpha, 'minAlpha')}
              {row(r.beta, 'minBeta')}
              <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                <Typography>{r.legendary}</Typography>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <NumberField label={r.from} value={edited.minLegendary} onChange={(minLegendary) => set({ minLegendary })} />
                  <NumberField label={r.to} value={edited.maxLegendary} onChange={(maxLegendary) => set({ maxLegendary })} />
                </Box>
              </Stack>
              {!pasted && (
                <>
                  <Typography variant="subtitle2" component="h3">{r.must}</Typography>
                  <Typography variant="body2" color="textSecondary">{r.tiers}</Typography>
                  {row(r.safePath, 'safePath')}
                  {row(r.frontPlanet, 'frontPlanet')}
                  {row(r.highNext, 'highNext')}
                </>
              )}
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setEdited(usualRulesFor[style])}>{r.reset}</Button>
        <Button onClick={onClose}>{r.cancel}</Button>
        <Button variant="contained" onClick={() => onSave(edited)}>{r.save}</Button>
      </DialogActions>
    </Dialog>
  )
}
