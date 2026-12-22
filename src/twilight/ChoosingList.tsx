import { Box, Chip, Stack, Typography } from '@mui/material'
import { copy } from '../copy.ts'
import type { Game } from '../game/model.ts'
import { PlayerName } from '../game/PlayerName.tsx'

const p = copy.twilight.progress

export function ChoosingList({ game }: { game: Game }) {
  const { choosing, phase } = game.twilight!
  const showsFinished = phase === 'assign' || phase === 'starting'
  const count = game.players.length
  return (
    <Box sx={{ mt: 3 }}>
      <Typography sx={{ mb: 1.5 }}>{showsFinished ? p.assign(count - choosing.length, count) : p.cards(choosing.length, count)}</Typography>
      <Stack component="ul" aria-label={p.players} direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1, p: 0, m: 0 }}>
        {game.players.map((player) => {
          const marked = choosing.includes(player.id)
          const state = marked ? (showsFinished ? p.stillToFinish : p.choosing) : showsFinished ? p.finished : p.waitingForHand
          return (
            <Box component="li" key={player.id} aria-label={`${player.name}, ${state}`} sx={{ listStyle: 'none' }}>
              <Chip
                size="small"
                label={<PlayerName game={game} playerId={player.id} />}
                icon={showsFinished && !marked ? <span aria-hidden>{copy.symbols.tick}</span> : undefined}
                color={marked ? 'primary' : 'default'}
                variant={marked ? 'filled' : 'outlined'}
              />
            </Box>
          )
        })}
      </Stack>
    </Box>
  )
}
