import { Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, FormGroup, FormLabel, Stack, TextField, Typography } from '@mui/material'
import { ingredients } from '../../worker/map/value.ts'
import { copy } from '../copy.ts'
import { useCallback, useEffect, useRef, useState } from 'react'
import { optional } from './link.ts'
import type { Working } from './useMapEditor.ts'

const words = copy.map.option
const toggled = <T,>(list: readonly T[], item: T) => (list.includes(item) ? list.filter((i) => i !== item) : [...list, item])
const whole = (text: string, most: number) => Math.min(most, Math.max(0, Math.round(Number(text) || 0)))

function NumberField({ label, help, value, blank, most, onCommit }: { label: string; help: string; value: number | null; blank: number | null; most: number; onCommit: (next: number | null) => void }) {
  const [text, setText] = useState(value === null ? '' : String(value))
  const latest = useRef({ text, value, onCommit })
  useEffect(() => {
    latest.current = { text, value, onCommit }
  })
  const commit = useCallback(() => {
    const now = latest.current
    const next = now.text.trim() === '' ? blank : whole(now.text, most)
    if (next !== now.value) now.onCommit(next)
    return next
  }, [blank, most])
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
      slotProps={{ htmlInput: { min: 0, max: most } }}
    />
  )
}

export function MapOptions({ now, onChange, onClose }: { now: Working; onChange: (update: (now: Working) => Working) => void; onClose: () => void }) {
  const option = (change: Partial<Working['options']>) => onChange((w) => (Object.entries(change).every(([key, value]) => w.options[key as keyof Working['options']] === value) ? w : { ...w, options: { ...w.options, ...change } }))
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="map-options">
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
          <FormControlLabel label={words.pairs} control={<Checkbox checked={now.options.pairs} onChange={() => option({ pairs: !now.options.pairs })} />} />
          <NumberField label={words.red} help={words.redHelp} value={Math.round(now.options.redShare * 100)} blank={0} most={100} onCommit={(next) => option({ redShare: (next ?? 0) / 100 })} />
          <NumberField label={words.legendary} help={words.noLimit} value={now.options.maxLegendary} blank={null} most={20} onCommit={(next) => option({ maxLegendary: next })} />
          <FormGroup>
            <FormLabel>{words.value}</FormLabel>
            {ingredients.map((id) => (
              <FormControlLabel key={id} label={words.ingredient[id]} control={<Checkbox checked={!now.off.includes(id)} onChange={() => onChange((w) => ({ ...w, off: toggled(w.off, id) }))} />} />
            ))}
          </FormGroup>
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>{words.done}</Button></DialogActions>
    </Dialog>
  )
}
