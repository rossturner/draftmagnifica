import { Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, FormGroup, FormLabel, Stack, TextField, Typography } from '@mui/material'
import { usualWeights, type Weight, weightNames } from '../../worker/map/value.ts'
import { copy } from '../copy.ts'
import { useCallback, useEffect, useRef, useState } from 'react'
import { optional, WORTH_LIMIT } from '../../worker/map/link.ts'
import type { Working } from './useMapEditor.ts'

const words = copy.map.option
const toggled = <T,>(list: readonly T[], item: T) => (list.includes(item) ? list.filter((i) => i !== item) : [...list, item])
const within = (text: string, least: number, most: number, places: number) => Math.min(most, Math.max(least, Number((Number(text) || 0).toFixed(places))))

function NumberField({ label, help, value, blank, least = 0, most, places = 0, onCommit }: { label: string; help?: string; value: number | null; blank: number | null; least?: number; most: number; places?: number; onCommit: (next: number | null) => void }) {
  const [text, setText] = useState(value === null ? '' : String(value))
  const [seen, setSeen] = useState(value)
  if (seen !== value) {
    setSeen(value)
    setText(value === null ? '' : String(value))
  }
  const latest = useRef({ text, value, onCommit })
  useEffect(() => {
    latest.current = { text, value, onCommit }
  })
  const commit = useCallback(() => {
    const now = latest.current
    const next = now.text.trim() === '' ? blank : within(now.text, least, most, places)
    if (next !== now.value) now.onCommit(next)
    return next
  }, [blank, least, most, places])
  useEffect(() => () => void commit(), [commit])
  const finish = () => {
    const next = commit()
    setText(next === null ? '' : String(next))
  }
  return (
    <TextField
      size="small"
      type="number"
      label={label}
      helperText={help}
      value={text}
      onChange={(event) => setText(event.target.value)}
      onBlur={finish}
      onKeyDown={(event) => event.key === 'Enter' && finish()}
      slotProps={{ htmlInput: { min: least, max: most, step: places ? 0.5 : 1 } }}
    />
  )
}

const pair = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, alignItems: 'start' }

export function MapOptions({ now, onChange, onClose }: { now: Working; onChange: (update: (now: Working) => Working) => void; onClose: () => void }) {
  const option = (change: Partial<Working['options']>) => onChange((w) => (Object.entries(change).every(([key, value]) => w.options[key as keyof Working['options']] === value) ? w : { ...w, options: { ...w.options, ...change } }))
  const weigh = (name: Weight, worth: number) => onChange((w) => (w.weights[name] === worth ? w : { ...w, weights: { ...w.weights, [name]: worth } }))
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="map-options">
      <DialogTitle id="map-options">{copy.map.options}</DialogTitle>
      <DialogContent>
        <Stack sx={{ gap: 2 }}>
          <FormGroup>
            <FormLabel>{words.expansions}</FormLabel>
            {optional.map((id) => (
              <FormControlLabel key={id} label={copy.expansions[id]} control={<Checkbox checked={now.expansions.includes(id)} onChange={() => onChange((w) => ({ ...w, expansions: toggled(w.expansions, id) }))} />} />
            ))}
            <Typography variant="caption" color="text.secondary">{words.always}</Typography>
          </FormGroup>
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
          <Stack sx={{ gap: 2 }}>
            <Box>
              <FormLabel>{words.value}</FormLabel>
              <Typography variant="body2" color="text.secondary">{words.valueHelp}</Typography>
            </Box>
            <Box sx={pair}>
              {weightNames.map((name) => (
                <NumberField key={name} label={words.weight[name]} value={now.weights[name]} blank={usualWeights[name]} least={-WORTH_LIMIT} most={WORTH_LIMIT} places={2} onCommit={(next) => weigh(name, next!)} />
              ))}
            </Box>
            <Button sx={{ alignSelf: 'start' }} onClick={() => onChange((w) => ({ ...w, weights: usualWeights }))}>{words.usual}</Button>
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>{words.done}</Button></DialogActions>
    </Dialog>
  )
}
