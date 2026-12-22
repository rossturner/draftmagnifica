import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material'
import { useId } from 'react'
import { copy } from '../copy.ts'

export function CardTextDialog({ title, text, onClose }: { title: string; text: string | undefined; onClose: () => void }) {
  const id = useId()
  return (
    <Dialog open onClose={onClose} aria-labelledby={id} fullWidth maxWidth="sm">
      <DialogTitle id={id}>{title}</DialogTitle>
      <DialogContent>
        <Typography sx={{ whiteSpace: 'pre-line' }}>{text}</Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{copy.play.close}</Button>
      </DialogActions>
    </Dialog>
  )
}
