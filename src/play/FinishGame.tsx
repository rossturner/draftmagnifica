import { Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Radio, RadioGroup, Typography } from '@mui/material'
import { useId, useState } from 'react'
import { copy } from '../copy.ts'
import { bySeat, type Game } from '../game/model.ts'
import { useBusy } from '../live/busy.ts'
import { PlayerRow } from './PlayerPicker.tsx'
import { leader } from './historyText.ts'
import type { Recorder } from './useRecord.ts'

const f = copy.play.finish

export function FinishGame({ game, recorder, onClose }: { game: Game; recorder: Recorder; onClose: () => void }) {
  useBusy(true)
  const id = useId()
  const [winner, setWinner] = useState(leader(game).id)
  const seated = bySeat(game.players)
  return (
    <Dialog open onClose={onClose} aria-labelledby={id} fullWidth maxWidth="xs">
      <DialogTitle id={id}>{f.title}</DialogTitle>
      <DialogContent>
        <Typography sx={{ mb: 1.5 }}>{f.body}</Typography>
        <RadioGroup aria-label={f.winner} value={winner} onChange={(event) => setWinner(event.target.value)}>
          {seated.map((player) => (
            <FormControlLabel key={player.id} value={player.id} control={<Radio />} label={<PlayerRow player={player} />} />
          ))}
        </RadioGroup>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{copy.game.cancel}</Button>
        <Button
          variant="contained"
          onClick={() => {
            recorder.send({ kind: 'finish', winner, counter: game.play!.counter })
            onClose()
          }}
        >
          {f.confirm}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
