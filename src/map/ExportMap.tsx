import { Alert, Button, Stack, TextField, Typography } from '@mui/material'
import { useState } from 'react'
import type { Shared } from '../../worker/map/link.ts'
import { spaceKey } from '../../worker/map/spaces.ts'
import { exportMap, type Form } from '../../worker/map/strings.ts'
import { copy } from '../copy.ts'
import { asides, tileFinder } from './scene.ts'

const words = copy.map.string
const forms: Form[] = ['lab', 'tabletop', 'async']

export function ExportMap({ shared }: { shared: Shared }) {
  const [copied, setCopied] = useState<Form | null>(null)
  const [refused, setRefused] = useState(false)
  const find = tileFinder(shared.map, shared.expansions)
  const numbers = [...new Set([...shared.map.spaces.map((s) => find(spaceKey(s))?.id), ...asides(shared.map).map((a) => a.tile)])]
    .filter((id) => id !== undefined)
    .sort((a, b) => parseInt(a) - parseInt(b))
  return (
    <>
      <Typography variant="h6" component="h3">{words.export}</Typography>
      {forms.map((form) => {
        const made = exportMap(shared.map, form, shared.expansions.includes('te'))
        return (
          <Stack key={form} direction="row" sx={{ gap: 1, alignItems: 'center' }}>
            <TextField size="small" fullWidth label={words.form[form]} value={'text' in made ? made.text : ''} helperText={'blocked' in made ? words.blocked[made.blocked] : undefined} slotProps={{ htmlInput: { readOnly: true }, inputLabel: { shrink: true } }} />
            <Button aria-label={copied === form ? words.copied(words.form[form]) : words.copy(words.form[form])} disabled={!('text' in made)} onClick={() => 'text' in made && void navigator.clipboard.writeText(made.text).then(() => { setRefused(false); setCopied(form) }, () => { setCopied(null); setRefused(true) })}>
              {copied === form ? copy.map.copied : copy.symbols.copy}
            </Button>
          </Stack>
        )
      })}
      {refused && <Alert severity="info">{words.notCopied}</Alert>}
      <Typography variant="h6" component="h3">{words.tiles}</Typography>
      <Typography variant="body2" color="text.secondary">{words.tilesHelp}</Typography>
      <Typography>{numbers.join(', ')}</Typography>
    </>
  )
}
