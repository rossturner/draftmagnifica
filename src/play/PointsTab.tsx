import { Box, Button, Collapse, List, ListItemButton, Typography } from '@mui/material'
import { useState } from 'react'
import { sourceById } from '../../worker/play/cards.ts'
import { copy } from '../copy.ts'
import { byTotal, type Game, playerName } from '../game/model.ts'
import { PlayerIcon } from '../game/PlayerName.tsx'
import { cinzel, gold, playerColours } from '../theme.ts'
import { lawName, objectiveName, sourceName } from './historyText.ts'
import { ObjectivesPanel } from './ObjectivesPanel.tsx'
import { Panel } from './Panel.tsx'
import { useOpen } from './open.ts'
import type { Recorder } from './useRecord.ts'

const p = copy.play.points

function Sources({ game, playerId, recorder }: { game: Game; playerId: string; recorder: Recorder }) {
  const play = game.play!
  const open = useOpen()
  const objectives = play.objectives.filter((o) => o.scoredBy.includes(playerId))
  const secrets = play.secrets[playerId] ?? 0
  const points = play.points.filter((point) => point.playerId === playerId)
  const line = { display: 'flex', alignItems: 'center', gap: 1, minHeight: 36 }
  if (objectives.length === 0 && secrets === 0 && points.length === 0) return <Typography variant="body2" color="textSecondary" sx={{ pl: 6, pb: 1.5 }}>{p.none}</Typography>
  return (
    <Box sx={{ pl: 6, pb: 1.5 }}>
      {objectives.map((o) => <Typography key={o.id} variant="body2" sx={line}>{copy.play.points.worth(objectiveName(o.id), o.worth)}</Typography>)}
      {secrets !== 0 && <Typography variant="body2" sx={line}>{p.secretCount(secrets)}</Typography>}
      {points.map((point) => {
        const law = point.source === 'law'
        const base = law ? lawName(point.card) : sourceName(point.source)
        const text = point.description ? p.described(base, point.description) : point.from ? p.fromPlayer(base, playerName(game, point.from)) : base
        return (
          <Box key={`${point.position}-${point.source}`} sx={line}>
            <Typography variant="body2" sx={{ flexGrow: 1 }}>{p.worth(text, point.points)}</Typography>
            {!law && sourceById.get(point.source)?.moves && <Button size="small" disabled={recorder.blocked} onClick={() => open({ kind: 'movePoint', position: point.position, from: playerId })}>{p.move}</Button>}
            {!law && <Button size="small" disabled={recorder.blocked} onClick={() => recorder.send({ kind: 'remove', position: point.position, playerId })}>{p.remove}</Button>}
          </Box>
        )
      })}
    </Box>
  )
}

export function Totals({ game, recorder }: { game: Game; recorder: Recorder }) {
  const play = game.play!
  const [open, setOpen] = useState<string | null>(null)
  const openDialog = useOpen()
  const ranked = byTotal(game)
  return (
    <Panel title={p.title}>
      <List disablePadding>
        {ranked.map((player) => {
          const total = play.totals[player.id] ?? 0
          return (
            <Box key={player.id}>
              <ListItemButton aria-expanded={open === player.id} aria-label={p.total(player.name, total)} onClick={() => setOpen(open === player.id ? null : player.id)} sx={{ gap: 1.25, px: 0.5, minHeight: 48 }}>
                <PlayerIcon player={player} size={26} spaced={false} />
                <Typography sx={{ width: 84, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flexShrink: 0 }}>{player.name}</Typography>
                <Box sx={{ flexGrow: 1, height: 8, borderRadius: 9, bgcolor: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
                  <Box sx={{ height: '100%', width: `${Math.min(100, Math.max(0, total) / play.victoryPoints * 100)}%`, bgcolor: playerColours[player.result?.colourId ?? ''] ?? gold }} />
                </Box>
                <Typography sx={{ fontFamily: cinzel, fontWeight: 700, fontSize: '1.2rem', color: gold, width: 28, textAlign: 'right' }}>{total}</Typography>
              </ListItemButton>
              <Collapse in={open === player.id} unmountOnExit>
                <Sources game={game} playerId={player.id} recorder={recorder} />
              </Collapse>
            </Box>
          )
        })}
      </List>
      <Button fullWidth variant="outlined" sx={{ mt: 1.5 }} disabled={recorder.blocked} onClick={() => openDialog({ kind: 'points' })}>{p.add}</Button>
    </Panel>
  )
}

export function PointsTab({ game, recorder }: { game: Game; recorder: Recorder }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '5fr 7fr' }, gap: 3, alignItems: 'start' }}>
      <Totals game={game} recorder={recorder} />
      <Panel title={copy.play.objectives.title}>
        <ObjectivesPanel game={game} recorder={recorder} />
      </Panel>
    </Box>
  )
}
