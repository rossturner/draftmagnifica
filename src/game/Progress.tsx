import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material'
import { type ReactNode, useState } from 'react'
import { copy } from '../copy.ts'
import { type Game, type GamePlayer, hasFinished, isDraftStage } from './model.ts'
import { PlayerName } from './PlayerName.tsx'
import type { Change } from './useChange.ts'

const p = copy.game.progress

export function Progress({
  game,
  change,
  editor,
  blocked,
}: {
  game: Game
  change: Change
  editor: (player: GamePlayer, close: () => void) => ReactNode
  blocked?: string
}) {
  const [enteringId, setEnteringId] = useState<string | null>(null)
  const enter = (player: GamePlayer) => {
    change.reset()
    setEnteringId(player.id)
  }
  const close = () => {
    change.reset()
    setEnteringId(null)
  }
  const stage = game.stage
  if (!isDraftStage(stage)) return null
  const entering = game.players.find((player) => player.id === enteringId && !hasFinished(player))
  const done = game.players.filter(hasFinished).length
  const others = game.players.filter((player) => !hasFinished(player) && player.id !== game.me?.playerId)
  return (
    <Box sx={{ mt: game.me ? 3 : 0 }}>
      <Typography sx={{ mb: 1.5 }}>{p[stage](done, game.players.length)}</Typography>
      <Stack component="ul" aria-label={p.players} direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1, p: 0, m: 0, mb: 2 }}>
        {game.players.map((player) => (
          <Box
            component="li"
            key={player.id}
            aria-label={`${player.name}, ${hasFinished(player) ? p.done[stage] : p.waiting[stage]}`}
            sx={{ listStyle: 'none' }}
          >
            <Chip
              size="small"
              label={<PlayerName game={game} playerId={player.id} />}
              icon={hasFinished(player) ? <span aria-hidden>{copy.symbols.tick}</span> : undefined}
              color={hasFinished(player) ? 'primary' : 'default'}
              variant={hasFinished(player) ? 'filled' : 'outlined'}
            />
          </Box>
        ))}
      </Stack>
      {blocked ? (
        <Typography color="text.secondary">{blocked}</Typography>
      ) : (
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
          {others.map((player) => (
            <Button key={player.id} size="small" variant="outlined" onClick={() => enter(player)}>
              {p.enterFor(player.name)}
            </Button>
          ))}
        </Stack>
      )}
      {entering && (
        <Dialog open onClose={close} aria-labelledby="enter-for" fullWidth maxWidth="md">
          <DialogTitle id="enter-for">{p.enterTitle[stage](entering.name)}</DialogTitle>
          <DialogContent>{editor(entering, close)}</DialogContent>
          <DialogActions>
            <Button onClick={close}>{p.close}</Button>
          </DialogActions>
        </Dialog>
      )}
    </Box>
  )
}
