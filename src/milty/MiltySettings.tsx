import { Box, Button, Checkbox, FormControlLabel, FormHelperText, Stack, TextField, Typography } from '@mui/material'
import { useState } from 'react'
import type { SliceSource } from '../../worker/draft/model.ts'
import { SmallChoice } from '../components/SmallChoice.tsx'
import { copy } from '../copy.ts'
import type { FormErrors, FormValues } from '../pages/gameForm.ts'
import { SliceRulesDialog } from './SliceRulesDialog.tsx'

const m = copy.milty

function CountField({ label, value, fallback, error, onChange }: { label: string; value: number | null; fallback: number; error?: string; onChange: (value: number | null) => void }) {
  const [text, setText] = useState<string | null>(null)
  return (
    <TextField
      size="small"
      type="number"
      fullWidth
      label={label}
      value={text ?? String(value ?? fallback)}
      onChange={(event) => {
        setText(event.target.value)
        onChange(event.target.value === '' ? null : Number(event.target.value))
      }}
      onBlur={() => setText(null)}
      error={!!error}
      helperText={error}
    />
  )
}

export function MiltySettings({ values, errors, set }: { values: FormValues; errors: FormErrors; set: (changes: Partial<FormValues>) => void }) {
  const [rulesOpen, setRulesOpen] = useState(false)
  const random = values.source === 'random'
  return (
    <Stack spacing={1.5}>
      {random && (
        <CountField label={m.slices} value={values.sliceCount} fallback={values.players.length + 1} error={errors.sliceCount ?? errors.count} onChange={(sliceCount) => set({ sliceCount })} />
      )}
      <CountField label={m.pool} value={values.poolSize} fallback={values.players.length + 3} error={errors.poolSize} onChange={(poolSize) => set({ poolSize })} />
      <FormControlLabel control={<Checkbox size="small" checked={values.miltyBans} onChange={(event) => set({ miltyBans: event.target.checked })} />} label={<Typography variant="body2">{m.bans}</Typography>} />
      <SmallChoice
        label={m.source.label}
        value={values.source}
        onChange={(source: SliceSource) => set({ source })}
        choices={[{ value: 'random', title: m.source.random, text: '' }, { value: 'pasted', title: m.source.pasted, text: '' }]}
      />
      {!random && (
        <TextField
          multiline
          minRows={4}
          fullWidth
          label={m.pasted}
          value={values.pasted}
          onChange={(event) => set({ pasted: event.target.value })}
          error={!!errors.pasted || !!errors.count}
          helperText={errors.pasted ?? errors.count ?? m.pastedHelp}
        />
      )}
      {random && (
        <Box>
          <Button variant="outlined" onClick={() => setRulesOpen(true)}>
            {m.rulesButton}
          </Button>
          {errors.rules && <FormHelperText error>{errors.rules}</FormHelperText>}
        </Box>
      )}
      {rulesOpen && (
        <SliceRulesDialog
          rules={values.rules}
          onSave={(rules) => {
            set({ rules })
            setRulesOpen(false)
          }}
          onClose={() => setRulesOpen(false)}
        />
      )}
    </Stack>
  )
}
