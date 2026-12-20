import { Button, List, ListItem, ListItemText, Typography } from '@mui/material'
import { copy } from '../copy.ts'
import type { Game } from '../game/model.ts'
import { historyText, recorderName } from './historyText.ts'
import { Panel } from './Panel.tsx'
import type { Recorder } from './useRecord.ts'

const h = copy.play.history
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })
const dated = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
const when = (at: string) => {
  const date = new Date(at)
  return (date.toDateString() === new Date().toDateString() ? clock : dated).format(date)
}

export function HistoryTab({ game, recorder }: { game: Game; recorder: Recorder }) {
  const entries = [...game.play!.history].reverse()
  return (
    <Panel title={h.title}>
      {entries.length === 0 && <Typography color="textSecondary">{h.none}</Typography>}
      <List disablePadding>
        {entries.map((entry, i) => (
          <ListItem key={entry.position} divider disableGutters secondaryAction={i === 0 ? <Button size="small" disabled={recorder.pending} onClick={() => recorder.undo()}>{copy.play.undoShort}</Button> : undefined}>
            <ListItemText primary={historyText(entry, game)} secondary={h.by(recorderName(entry), when(entry.recordedAt))} />
          </ListItem>
        ))}
      </List>
    </Panel>
  )
}
