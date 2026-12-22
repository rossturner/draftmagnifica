import { Box, Button, FormHelperText, Stack, TextField } from '@mui/material'
import { useState } from 'react'
import type { Catalogue, SliceSource } from '../../worker/draft/model.ts'
import { sliceSize } from '../../worker/milty/styles.ts'
import { SmallChoice } from '../components/SmallChoice.tsx'
import { copy } from '../copy.ts'
import { type FormErrors, type FormValues, maxPoolFor, maxSlicesFor, miltyFits, styleNeed } from '../pages/gameForm.ts'
import { SliceRulesDialog } from './SliceRulesDialog.tsx'

const m = copy.milty

type Props = { values: FormValues; errors: FormErrors; set: (changes: Partial<FormValues>) => void }

export function CountField({ label, value, fallback, error, help, onChange }: { label: string; value: number | null; fallback: number; error?: string; help?: string; onChange: (value: number | null) => void }) {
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
      helperText={error ?? help}
    />
  )
}

export function MiltySlices({ values, errors, set }: Props) {
  const [rulesOpen, setRulesOpen] = useState(false)
  const random = values.source === 'random'
  const ruled = random || values.style === 'eq'
  return (
    <Stack spacing={1.5}>
      <SmallChoice
        label={m.source.label}
        value={values.source}
        onChange={(source: SliceSource) => set({ source })}
        choices={[{ value: 'random', title: m.source.random, text: '' }, { value: 'pasted', title: m.source.pasted, text: '' }]}
      />
      {random ? (
        <CountField label={m.sliceCount} value={values.sliceCount} fallback={values.players.length + 1} error={errors.sliceCount ?? errors.count} help={miltyFits(values) || styleNeed(values) ? undefined : m.sliceCountHelp(sliceSize(values.style), values.players.length, maxSlicesFor(values))} onChange={(sliceCount) => set({ sliceCount })} />
      ) : (
        <TextField
          multiline
          minRows={4}
          fullWidth
          label={m.pasted}
          value={values.pasted}
          onChange={(event) => set({ pasted: event.target.value })}
          error={!!errors.pasted || !!errors.count}
          helperText={errors.pasted ?? errors.count ?? m.pastedHelp(sliceSize(values.style))}
        />
      )}
      {(ruled || errors.rules) && (
        <Box>
          {ruled && (
            <Button variant="outlined" onClick={() => setRulesOpen(true)}>
              {m.rulesButton}
            </Button>
          )}
          {errors.rules && <FormHelperText error>{errors.rules}</FormHelperText>}
        </Box>
      )}
      {rulesOpen && (
        <SliceRulesDialog
          style={values.style}
          pasted={!random}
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

export function MiltyFactions({ values, errors, set, catalogue }: Props & { catalogue: Catalogue | undefined }) {
  const help = catalogue && !miltyFits(values) ? m.poolHelp(values.players.length, maxPoolFor(values, catalogue)) : undefined
  return <CountField label={m.pool} value={values.poolSize} fallback={values.players.length + 3} error={errors.poolSize} help={help} onChange={(poolSize) => set({ poolSize })} />
}
