import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, List, ListItemButton, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { useId, useState } from 'react'
import { type Source, sourcesFor } from '../../worker/play/cards.ts'
import { copy } from '../copy.ts'
import { bySeat, type Game } from '../game/model.ts'
import { useBusy } from '../live/busy.ts'
import { PlayerRow } from './PlayerPicker.tsx'
import type { Recorder } from './useRecord.ts'

const p = copy.play.points
const SECRET = 'secret'

type Step = { kind: 'source' } | { kind: 'player'; source: string } | { kind: 'from'; source: string; playerId: string } | { kind: 'many'; source: Source }

export function AddPoints({ game, recorder, onClose }: { game: Game; recorder: Recorder; onClose: () => void }) {
  useBusy(true)
  const id = useId()
  const play = game.play!
  const [step, setStep] = useState<Step>({ kind: 'source' })
  const [marks, setMarks] = useState<Record<string, 1 | -1>>({})
  const [amount, setAmount] = useState('1')
  const [description, setDescription] = useState('')
  const seated = bySeat(game.players)
  const sources = sourcesFor(game.expansionIds, game.mode).filter((s) => !(s.once === 'game' && play.custodiansTaken))
  const done = (action: Parameters<Recorder['send']>[0]) => {
    recorder.send(action)
    onClose()
  }
  const pickSource = (sourceId: string) => {
    const source = sources.find((s) => s.id === sourceId)
    if (source?.many) return setStep({ kind: 'many', source })
    return setStep({ kind: 'player', source: sourceId })
  }
  const pickPlayer = (source: string, playerId: string) => {
    if (source === SECRET) return done({ kind: 'secret', playerId, points: 1 })
    if (sources.find((s) => s.id === source)?.from) return setStep({ kind: 'from', source, playerId })
    return done({ kind: 'points', source, players: [{ playerId, points: 1 }] })
  }
  const players = (onPick: (playerId: string) => void, exclude?: string) => (
    <List disablePadding>
      {seated.filter((each) => each.id !== exclude).map((each) => (
        <ListItemButton key={each.id} onClick={() => onPick(each.id)} sx={{ minHeight: 52, borderRadius: 1 }}>
          <PlayerRow player={each} />
        </ListItemButton>
      ))}
    </List>
  )
  let title = p.source
  let body = (
    <List disablePadding>
      {[{ id: SECRET, name: p.secret }, ...sources].map((source) => (
        <ListItemButton key={source.id} divider onClick={() => pickSource(source.id)} sx={{ minHeight: 48 }}>
          {source.name}
        </ListItemButton>
      ))}
    </List>
  )
  let confirm = null
  if (step.kind === 'player') {
    title = step.source === SECRET ? p.whoSecret : p.who
    body = players((playerId) => pickPlayer(step.source, playerId))
  } else if (step.kind === 'from') {
    title = p.from
    body = players((from) => done({ kind: 'points', source: step.source, players: [{ playerId: step.playerId, points: 1 }], from }), step.playerId)
  } else if (step.kind === 'many') {
    const { source } = step
    title = source.name
    const number = Number(amount)
    const amountOk = Number.isInteger(number) && number !== 0 && Math.abs(number) <= 20 && (source.lose || number > 0)
    const chosen = Object.entries(marks).map(([playerId, sign]) => ({ playerId, points: source.anyAmount ? number : sign }))
    const ready = chosen.length > 0 && (!source.anyAmount || amountOk) && (!source.described || description.trim().length > 0)
    body = (
      <Box>
        <Typography variant="overline" color="primary" component="h3">{p.players}</Typography>
        {seated.map((each) => (
          <Box key={each.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.75, borderBottom: 1, borderColor: 'divider' }}>
            <Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'center', minWidth: 0 }}><PlayerRow player={each} /></Box>
            <ToggleButtonGroup
              exclusive
              size="small"
              color="primary"
              aria-label={each.name}
              value={marks[each.id] ?? null}
              onChange={(_, value: 1 | -1 | null) => setMarks(({ [each.id]: _old, ...rest }) => (value ? { ...rest, [each.id]: value } : rest))}
            >
              <ToggleButton value={1}>{source.anyAmount && number < 0 ? p.loses : p.gains}</ToggleButton>
              {source.lose && !source.anyAmount && <ToggleButton value={-1}>{p.loses}</ToggleButton>}
            </ToggleButtonGroup>
          </Box>
        ))}
        {source.anyAmount && (
          <TextField fullWidth size="small" type="number" label={p.amount} value={amount} onChange={(event) => setAmount(event.target.value)} helperText={source.lose ? p.amountHelp : undefined} error={!amountOk} sx={{ mt: 2 }} slotProps={{ htmlInput: { step: 1 } }} />
        )}
        {source.described && (
          <TextField fullWidth size="small" label={p.description} value={description} onChange={(event) => setDescription(event.target.value)} sx={{ mt: 2 }} slotProps={{ htmlInput: { maxLength: 100 } }} />
        )}
      </Box>
    )
    confirm = (
      <Button variant="contained" disabled={!ready} onClick={() => done({ kind: 'points', source: source.id, players: chosen, ...(source.described ? { description: description.trim() } : {}) })}>
        {p.confirm}
      </Button>
    )
  }
  return (
    <Dialog open onClose={onClose} aria-labelledby={id} fullWidth maxWidth="xs">
      <DialogTitle id={id}>{title}</DialogTitle>
      <DialogContent sx={{ px: step.kind === 'many' ? 3 : 1 }}>{body}</DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{copy.game.cancel}</Button>
        {confirm}
      </DialogActions>
    </Dialog>
  )
}
