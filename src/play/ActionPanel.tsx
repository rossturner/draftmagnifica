import { Box, Button, Chip, List, ListItemButton, Stack, Typography } from '@mui/material'
import { strategyCardName } from '../../worker/play/cards.ts'
import { everyonePassed } from '../../worker/play/view.ts'
import { copy } from '../copy.ts'
import { type Game, tokensOf } from '../game/model.ts'
import { PlayerIcon } from '../game/PlayerName.tsx'
import { cinzel, gold } from '../theme.ts'
import { Panel } from './Panel.tsx'
import { useOpen } from './open.ts'
import type { Recorder } from './useRecord.ts'

const a = copy.play.action

export function ActionPanel({ game, recorder }: { game: Game; recorder: Recorder }) {
  const play = game.play!
  const open = useOpen()
  const acting = game.players.find((p) => p.id === play.acting)
  const allPassed = everyonePassed(play)
  return (
    <Panel title={a.title} now>
      {acting ? (
        <>
          <Stack direction="row" spacing={1.75} sx={{ alignItems: 'center', mb: 1.75 }}>
            <PlayerIcon player={acting} size={52} spaced={false} />
            <Box>
              <Typography variant="body2" color="textSecondary">{a.actingNow}</Typography>
              <Typography sx={{ fontFamily: cinzel, fontWeight: 600, fontSize: '1.55rem', lineHeight: 1.15 }}>{acting.name}</Typography>
            </Box>
          </Stack>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, mb: 1.5 }}>
            <Button variant="contained" size="large" disabled={recorder.blocked} onClick={() => recorder.send({ kind: 'endTurn', playerId: acting.id })}>{a.endTurn}</Button>
            <Button variant="outlined" size="large" disabled={recorder.blocked} onClick={() => recorder.send({ kind: 'pass', playerId: acting.id })}>{a.pass}</Button>
          </Box>
        </>
      ) : (
        <Typography color="textSecondary" sx={{ mb: 1 }}>{allPassed ? a.allPassed : a.nobody}</Typography>
      )}
      <List disablePadding>
        {play.turnOrder.map((turn) => {
          const player = game.players.find((p) => p.id === turn.playerId)!
          const passed = play.passed.includes(turn.playerId)
          const now = turn.playerId === play.acting
          return (
            <ListItemButton key={turn.playerId} divider disabled={recorder.blocked} onClick={() => recorder.send({ kind: 'act', playerId: turn.playerId })} sx={{ gap: 1.25, px: 0.5, minHeight: 52, opacity: passed ? 0.5 : 1 }}>
              <Typography component="span" sx={{ fontFamily: cinzel, fontWeight: 700, fontSize: '1.15rem', color: gold, width: 20, textAlign: 'center', flexShrink: 0 }}>{turn.number}</Typography>
              <PlayerIcon player={player} size={26} spaced={false} />
              <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography component="span" sx={{ fontWeight: 600 }}>{player.name}</Typography>{' '}
                <Typography component="span" variant="body2" color="textSecondary">{turn.cards.map((c) => strategyCardName[c]).join(copy.symbols.separator)}</Typography>
                {tokensOf(play, turn.playerId) && <Typography variant="body2" sx={{ color: gold }}>{tokensOf(play, turn.playerId)}</Typography>}
              </Box>
              {passed ? <Chip size="small" variant="outlined" label={a.passed} /> : now ? <Chip size="small" variant="outlined" color="primary" label={a.acting} /> : null}
            </ListItemButton>
          )
        })}
      </List>
      <Typography variant="body2" color="textSecondary" sx={{ mt: 1, mb: 2 }}>{a.makeTurn}</Typography>
      <Stack spacing={1}>
        {play.naalu && <Button variant="outlined" disabled={recorder.blocked} onClick={() => open({ kind: 'zero' })}>{a.zero}</Button>}
        <Button fullWidth variant={acting ? 'outlined' : 'contained'} size="large" disabled={recorder.blocked} onClick={() => recorder.send({ kind: 'next', counter: play.counter })}>{a.start}</Button>
      </Stack>
    </Panel>
  )
}
