import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material'
import { useId, useState } from 'react'
import { copy } from '../copy.ts'

interface Common {
  title: string
  body?: string[]
  confirm: string
  danger?: boolean
  onClose: () => void
}

export function Confirm({ title, body = [], confirm, danger, phrase, onClose, onConfirm }: Common & { phrase?: string; onConfirm: () => void }) {
  const id = useId()
  const [typed, setTyped] = useState('')
  return (
    <Dialog open onClose={onClose} aria-labelledby={id}>
      <DialogTitle id={id}>{title}</DialogTitle>
      <DialogContent>
        {body.map((text) => (
          <Typography key={text} sx={{ mb: 1 }}>
            {text}
          </Typography>
        ))}
        {phrase && (
          <>
            <Typography sx={{ mb: 1.5 }}>{copy.account.typeToConfirm(phrase)}</Typography>
            <TextField fullWidth size="small" label={copy.account.confirmLabel} value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" />
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{copy.game.cancel}</Button>
        <Button
          variant="contained"
          disabled={phrase !== undefined && typed.trim().toLowerCase() !== phrase}
          color={danger ? 'error' : 'primary'}
          onClick={() => {
            onConfirm()
            onClose()
          }}
        >
          {confirm}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export function AskName({
  title,
  body = [],
  confirm,
  label,
  initial = '',
  fallback = '',
  onClose,
  onConfirm,
}: Common & { label: string; initial?: string; fallback?: string; onConfirm: (name: string) => void }) {
  const id = useId()
  const [name, setName] = useState(initial)
  const trimmed = name.trim() || fallback
  const submit = () => {
    if (!trimmed || trimmed.length > 40) return
    onConfirm(trimmed)
    onClose()
  }
  return (
    <Dialog open onClose={onClose} aria-labelledby={id} fullWidth maxWidth="xs">
      <DialogTitle id={id}>{title}</DialogTitle>
      <DialogContent>
        {body.map((text) => (
          <Typography key={text} sx={{ mb: 1.5 }}>
            {text}
          </Typography>
        ))}
        <TextField
          autoFocus
          fullWidth
          size="small"
          label={label}
          placeholder={fallback || undefined}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && submit()}
          error={trimmed.length > 40}
          helperText={trimmed.length > 40 ? copy.form.errors.nameLong : undefined}
          sx={{ mt: 1 }}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{copy.game.cancel}</Button>
        <Button variant="contained" disabled={!trimmed || trimmed.length > 40} onClick={submit}>
          {confirm}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
