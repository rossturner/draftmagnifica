import { Button } from '@mui/material'
import { copy } from '../copy.ts'
import type { Game } from '../game/model.ts'
import { historyText } from './historyText.ts'
import type { Recorder } from './useRecord.ts'

export function UndoLatest({ game, recorder }: { game: Game; recorder: Recorder }) {
  const last = game.play!.history.at(-1)
  if (!last) return null
  return (
    <Button size="small" disabled={recorder.pending} onClick={() => recorder.undo()} sx={{ mt: 0.5, ml: -0.75, textAlign: 'left', justifyContent: 'flex-start' }}>
      {copy.play.undo(historyText(last, game))}
    </Button>
  )
}
