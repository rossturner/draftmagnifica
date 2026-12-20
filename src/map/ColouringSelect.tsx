import { MenuItem, TextField } from '@mui/material'
import { copy } from '../copy.ts'
import type { Colouring } from './scene.ts'

const words = copy.map.colouring
const choices: Colouring[] = ['none', 'selected', 'rex', 'home']

export function ColouringSelect({ value, onChange }: { value: Colouring; onChange: (next: Colouring) => void }) {
  return (
    <TextField select size="small" label={words.label} value={value} onChange={(event) => onChange(event.target.value as Colouring)} helperText={value === 'none' ? undefined : words.help} slotProps={{ select: { MenuProps: { transitionDuration: { enter: 150, exit: 0 } } } }} sx={{ minWidth: 220 }}>
      {choices.map((c) => <MenuItem key={c} value={c}>{words[c]}</MenuItem>)}
    </TextField>
  )
}
