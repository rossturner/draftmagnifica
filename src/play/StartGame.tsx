import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Radio, RadioGroup, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { useId, useState } from 'react'
import { choosesCardsEach } from '../../worker/play/state.ts'
import { copy } from '../copy.ts'
import { bySeat, type Game } from '../game/model.ts'
import { useBusy } from '../live/busy.ts'
import { PlayerRow } from './PlayerPicker.tsx'
import { useRecord } from './useRecord.ts'

const s = copy.play.start
const f = copy.form

function StartDialog({ game, onClose }: { game: Game; onClose: () => void }) {
  useBusy(true)
  const id = useId()
  const recorder = useRecord(game)
  const [victoryPoints, setVictoryPoints] = useState(game.victoryPoints)
  const [cardsEach, setCardsEach] = useState(game.cardsEach)
  const [speaker, setSpeaker] = useState<string | null>(null)
  const needsSpeaker = !game.speakerPlayerId
  const seated = bySeat(game.players)
  return (
    <Dialog open onClose={onClose} aria-labelledby={id} fullWidth maxWidth="sm">
      <DialogTitle id={id}>{s.title}</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5}>
          <Typography>{s.body}</Typography>
          {game.build?.turn && <Alert severity="warning">{s.unfinishedMap}</Alert>}
          <Box>
            <Typography id={`${id}-points`} variant="body2" color="textSecondary" gutterBottom>{f.victoryPoints}</Typography>
            <ToggleButtonGroup exclusive color="primary" value={victoryPoints} onChange={(_, value: number | null) => value && setVictoryPoints(value)} aria-labelledby={`${id}-points`}>
              {[10, 12, 14].map((n) => <ToggleButton key={n} value={n} sx={{ px: 2.5 }}>{n}</ToggleButton>)}
            </ToggleButtonGroup>
          </Box>
          {choosesCardsEach(game.players.length) && (
            <Box>
              <Typography id={`${id}-cards`} variant="body2" color="textSecondary" gutterBottom>{f.cardsEach}</Typography>
              <ToggleButtonGroup exclusive color="primary" value={cardsEach} onChange={(_, value: number | null) => value && setCardsEach(value)} aria-labelledby={`${id}-cards`}>
                <ToggleButton value={1}>{f.oneEach}</ToggleButton>
                <ToggleButton value={2}>{f.twoEach}</ToggleButton>
              </ToggleButtonGroup>
            </Box>
          )}
          {needsSpeaker && (
            <Box>
              <Typography id={`${id}-speaker`} variant="body2" color="textSecondary">{copy.play.speaker}</Typography>
              <RadioGroup aria-labelledby={`${id}-speaker`} value={speaker ?? ''} onChange={(event) => setSpeaker(event.target.value)}>
                {seated.map((player) => <FormControlLabel key={player.id} value={player.id} control={<Radio />} label={<PlayerRow player={player} />} />)}
              </RadioGroup>
            </Box>
          )}
          {recorder.error && <Alert severity="error">{recorder.error.message}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{copy.game.cancel}</Button>
        <Button variant="contained" disabled={(needsSpeaker && !speaker) || recorder.pending} onClick={() => recorder.start({ speakerPlayerId: needsSpeaker ? speaker : null, victoryPoints, cardsEach }, { onDone: onClose })}>
          {s.button}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export function StartGame({ game }: { game: Game }) {
  const [open, setOpen] = useState(false)
  if (!game.isOrganiser && !game.me) return null
  return (
    <Box>
      <Button variant="contained" size="large" onClick={() => setOpen(true)}>{s.button}</Button>
      {open && <StartDialog game={game} onClose={() => setOpen(false)} />}
    </Box>
  )
}
