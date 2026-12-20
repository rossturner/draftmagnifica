import { Box, Button, Link, Typography } from '@mui/material'
import { objectiveById, secretById } from '../../worker/play/cards.ts'
import { copy } from '../copy.ts'
import { bySeat, type Game } from '../game/model.ts'
import { useOpen } from './open.ts'
import { PlayerChoice } from './PlayerPicker.tsx'
import type { Recorder } from './useRecord.ts'

const o = copy.play.objectives

export function ObjectivesPanel({ game, recorder }: { game: Game; recorder: Recorder }) {
  const play = game.play!
  const open = useOpen()
  const seated = bySeat(game.players)
  const row = { display: 'flex', flexWrap: 'wrap', gap: 0.25, mt: 1 }
  return (
    <Box>
      {play.objectives.map((objective) => {
        const card = objective.secret ? secretById.get(objective.id) : objectiveById.get(objective.id)
        const name = card?.name ?? objective.id
        return (
          <Box key={objective.id} sx={{ py: 1.25, borderBottom: 1, borderColor: 'divider' }}>
            <Box>
              {objective.secret ? (
                <Typography component="span" sx={{ fontWeight: 600 }}>{name}</Typography>
              ) : (
                <Link component="button" type="button" underline="always" color="inherit" sx={{ fontWeight: 600, textAlign: 'left', verticalAlign: 'baseline', textDecorationColor: 'rgba(255,255,255,0.35)' }} disabled={recorder.blocked} onClick={() => open({ kind: 'objective', id: objective.id })} aria-haspopup="dialog">
                  {name}
                </Link>
              )}{' '}
              <Typography component="span" variant="body2" color="textSecondary">{o.point(objective.worth)}</Typography>
            </Box>
            <Typography variant="body2" color="textSecondary">{card?.condition}</Typography>
            {objective.secret && <Typography variant="caption" color="textSecondary" sx={{ display: 'block' }}>{o.leaked}</Typography>}
            <Box role="group" aria-label={o.scorers(name)} sx={row}>
              {seated.map((p) => {
                const scored = objective.scoredBy.includes(p.id)
                return <PlayerChoice key={p.id} player={p} pressed={scored} disabled={recorder.blocked} onClick={() => recorder.send({ kind: scored ? 'unscore' : 'score', objective: objective.id, playerId: p.id })} />
              })}
            </Box>
          </Box>
        )
      })}
      <Box sx={{ py: 1.25 }}>
        <Typography component="span" sx={{ fontWeight: 600 }}>{o.secret}</Typography>{' '}
        <Typography component="span" variant="body2" color="textSecondary">{o.secretEach}</Typography>
        <Box role="group" aria-label={o.secret} sx={row}>
          {seated.map((p) => {
            const count = play.secrets[p.id] ?? 0
            return <PlayerChoice key={p.id} player={p} pressed={count > 0} count={count > 1 ? count : undefined} label={o.secretCount(p.name, count)} disabled={recorder.blocked} onClick={() => (count > 0 ? open({ kind: 'secret', playerId: p.id }) : recorder.send({ kind: 'secret', playerId: p.id, points: 1 }))} />
          })}
        </Box>
      </Box>
      <Button fullWidth variant="outlined" disabled={recorder.blocked} onClick={() => open({ kind: 'reveal' })} sx={{ mt: 1 }}>{o.add}</Button>
    </Box>
  )
}
