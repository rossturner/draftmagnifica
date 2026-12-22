import { Box, Chip, Stack, Typography } from '@mui/material'
import { copy } from '../copy.ts'
import type { Game } from '../game/model.ts'
import { PlayerName } from '../game/PlayerName.tsx'

const p = copy.twilight.progress

export function ChoosingList({ game }: { game: Game }) {
  const { choosing, phase } = game.twilight!
  const words = phase === 'assign' || phase === 'starting' ? p.finishing : p.choosing
  const rows = [
    { title: words.waiting, done: false, players: game.players.filter((player) => choosing.includes(player.id)) },
    { title: words.done, done: true, players: game.players.filter((player) => !choosing.includes(player.id)) },
  ].filter((row) => row.players.length > 0)
  return (
    <Stack spacing={2} sx={{ mt: 3 }}>
      {rows.map(({ title, done, players }) => (
        <Box key={title}>
          <Typography sx={{ mb: 1 }}>{title}</Typography>
          <Stack component="ul" aria-label={title} direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1, p: 0, m: 0 }}>
            {players.map((player) => (
              <Box component="li" key={player.id} sx={{ listStyle: 'none' }}>
                <Chip
                  size="small"
                  label={<PlayerName game={game} playerId={player.id} />}
                  icon={done ? <span aria-hidden>{copy.symbols.tick}</span> : undefined}
                  color={done ? 'primary' : 'default'}
                  variant={done ? 'filled' : 'outlined'}
                />
              </Box>
            ))}
          </Stack>
        </Box>
      ))}
    </Stack>
  )
}
