import { Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack, TextField, Typography } from '@mui/material'
import { type FormEvent, useState } from 'react'
import { copy } from '../copy.ts'
import { NAME_LIMIT } from '../../worker/map/link.ts'

const words = copy.map.name

export function MapName({ name, fallback, onChange }: { name: string | undefined; fallback: string; onChange: ((name: string) => void) | null }) {
  const [open, setOpen] = useState(false)
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
      <Typography variant="h4" component="h1" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{name ?? fallback}</Typography>
      {onChange && (
        <IconButton aria-label={words.change} onClick={() => setOpen(true)}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
            <path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19 4 20zM14.5 6l3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </IconButton>
      )}
      {open && onChange && <NameDialog initial={name ?? ''} onSave={onChange} onClose={() => setOpen(false)} />}
    </Stack>
  )
}

export function NameDialog({ initial, required = false, onSave, onClose }: { initial: string; required?: boolean; onSave: (name: string) => void; onClose: () => void }) {
  const [text, setText] = useState(initial)
  const save = (event: FormEvent) => {
    event.preventDefault()
    onSave(text)
    onClose()
  }
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="map-name" slotProps={{ paper: { component: 'form', onSubmit: save } }}>
      <DialogTitle id="map-name">{words.title}</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          size="small"
          label={words.label}
          helperText={words.help}
          value={text}
          onChange={(event) => setText(event.target.value)}
          slotProps={{ htmlInput: { maxLength: NAME_LIMIT } }}
          sx={{ mt: 1 }}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{words.cancel}</Button>
        <Button variant="contained" type="submit" disabled={required && !text.trim()}>{words.save}</Button>
      </DialogActions>
    </Dialog>
  )
}
