import { Box, Button, Typography } from '@mui/material'
import { copy } from '../copy.ts'
import type { Game } from '../game/model.ts'
import { Panel } from './Panel.tsx'
import { useOpen } from './open.ts'
import type { Recorder } from './useRecord.ts'

const a = copy.play.agenda

export function AgendaPanel({ game, recorder }: { game: Game; recorder: Recorder }) {
  const play = game.play!
  const open = useOpen()
  return (
    <Panel title={a.title} now>
      <Typography color="textSecondary" sx={{ mb: 2 }}>{a.help}</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, mb: 1.5 }}>
        <Button variant="outlined" size="large" disabled={recorder.blocked} onClick={() => open({ kind: 'law' })}>{a.addLaw}</Button>
        <Button variant="outlined" size="large" disabled={recorder.blocked} onClick={() => open({ kind: 'points' })}>{copy.play.points.add}</Button>
      </Box>
      <Button fullWidth variant="contained" size="large" disabled={recorder.blocked} onClick={() => recorder.send({ kind: 'next', counter: play.counter })}>{copy.play.status.nextRound(play.round + 1)}</Button>
    </Panel>
  )
}
