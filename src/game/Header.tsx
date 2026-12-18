import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { useState } from 'react'
import { answer, api } from '../api.ts'
import { copy } from '../copy.ts'
import { daysToGo, formatDate } from '../dates.ts'
import { blank, check, type FormValues, fromGame, toBody } from '../pages/gameForm.ts'
import { type Game, statusOf } from './model.ts'
import { type Change, useChange } from './useChange.ts'

const g = copy.game
const f = copy.form

function EditDetails({ game, change, onClose }: { game: Game; change: Change; onClose: () => void }) {
  const [values, setValues] = useState<FormValues>({ ...blank, ...fromGame(game) })
  const [errors, setErrors] = useState<ReturnType<typeof check>>({})
  const set = (changes: Partial<FormValues>) => setValues((now) => ({ ...now, ...changes }))
  const save = () => {
    const { title, plannedDate, note } = check(values, undefined)
    setErrors({ title, plannedDate, note })
    if (title || plannedDate || note) return
    const body = toBody(values)
    const json = { title: body.title, plannedDate: body.plannedDate, note: body.note }
    change.mutate(() => answer(api.games[':gameId'].details.$put({ param: { gameId: game.id }, json })), { onSuccess: onClose })
  }
  return (
    <Dialog open onClose={onClose} aria-labelledby="edit-details" fullWidth maxWidth="sm">
      <DialogTitle id="edit-details">{g.editTitle}</DialogTitle>
      <DialogContent>
        <TextField
          fullWidth
          label={f.title}
          value={values.title}
          onChange={(event) => set({ title: event.target.value })}
          error={!!errors.title}
          helperText={errors.title}
          sx={{ mt: 1, mb: 2 }}
        />
        <ToggleButtonGroup
          exclusive
          size="small"
          value={values.dateKind}
          onChange={(_, kind) => kind && set({ dateKind: kind })}
          sx={{ mb: 2, display: 'flex' }}
        >
          <ToggleButton value="day">{f.exactDate}</ToggleButton>
          <ToggleButton value="month">{f.monthOnly}</ToggleButton>
          <ToggleButton value="none">{f.notDecided}</ToggleButton>
        </ToggleButtonGroup>
        {values.dateKind !== 'none' && (
          <TextField
            label={values.dateKind === 'day' ? f.date : f.month}
            type={values.dateKind === 'day' ? 'date' : 'month'}
            value={values.dateKind === 'day' ? values.day : values.month}
            onChange={(event) => set(values.dateKind === 'day' ? { day: event.target.value } : { month: event.target.value })}
            error={!!errors.plannedDate}
            helperText={errors.plannedDate}
            slotProps={{ inputLabel: { shrink: true } }}
            sx={{ mb: 2 }}
          />
        )}
        <TextField
          fullWidth
          multiline
          minRows={3}
          label={f.note}
          value={values.note}
          onChange={(event) => set({ note: event.target.value })}
          error={!!errors.note}
          helperText={errors.note ?? f.noteHelp}
        />
        {change.error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {change.error.message}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{g.cancel}</Button>
        <Button variant="contained" onClick={save} disabled={change.isPending}>
          {g.save}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export function Header({ game }: { game: Game }) {
  const change = useChange(game.id)
  const [editing, setEditing] = useState(false)
  const status = statusOf(game)
  const date = formatDate(game.plannedDate)
  const [today] = useState(() => new Date())
  const days = daysToGo(game.plannedDate, today)
  return (
    <Box>
      <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Typography variant="h4" component="h1" sx={{ fontSize: { xs: '1.5rem', sm: '2.125rem' } }}>
            {game.title}
          </Typography>
          {date && (
            <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
              {days === null ? date : `${date}${copy.symbols.separator}${g.daysToGo(days)}`}
            </Typography>
          )}
        </Box>
        <Chip color={status.mine ? 'primary' : 'default'} variant={status.mine ? 'filled' : 'outlined'} label={status.label} />
      </Stack>
      {(game.note || game.isOrganiser) && (
        <Paper variant="outlined" sx={{ mt: 2, p: 2, display: 'flex', gap: 2, alignItems: 'flex-start' }}>
          <Typography data-testid="note" sx={{ flexGrow: 1, whiteSpace: 'pre-line' }} color={game.note ? 'text.primary' : 'text.secondary'}>
            {game.note || f.noteHelp}
          </Typography>
          {game.isOrganiser && (
            <Button
              size="small"
              onClick={() => {
                change.reset()
                setEditing(true)
              }}
            >
              {g.edit}
            </Button>
          )}
        </Paper>
      )}
      {editing && <EditDetails game={game} change={change} onClose={() => setEditing(false)} />}
    </Box>
  )
}
