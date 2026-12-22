import { Box, Chip, Stack, Typography } from '@mui/material'
import { SPLICE_CARDS } from '../../worker/twilight/cards.ts'
import { copy } from '../copy.ts'
import type { Game } from '../game/model.ts'
import { PlayerName } from '../game/PlayerName.tsx'

const p = copy.twilight.progress
const REFERENCE_CARDS = 3

export function ChoosingList({ game }: { game: Game }) {
  return game.twilight!.keptCounts ? <CardCounts game={game} counts={game.twilight!.keptCounts} /> : <Finishing game={game} />
}

function CardCounts({ game, counts }: { game: Game; counts: Record<string, number> }) {
  const { choosing, phase } = game.twilight!
  const total = phase === 'splice' ? SPLICE_CARDS : REFERENCE_CARDS
  return (
    <Box sx={{ mt: 3 }}>
      <Typography sx={{ mb: 1 }}>{p.cards}</Typography>
      <Box component="ul" aria-label={p.cards} sx={{ display: 'grid', gridTemplateColumns: 'fit-content(45%) max-content 1fr', columnGap: 2, rowGap: 1, p: 0, m: 0 }}>
        {game.players.map((player) => {
          const kept = counts[player.id] ?? 0
          const toChoose = choosing.includes(player.id)
          return (
            <Box component="li" key={player.id} sx={{ display: 'grid', gridColumn: '1 / -1', gridTemplateColumns: 'subgrid', alignItems: 'baseline' }}>
              <Typography component="span" sx={{ overflowWrap: 'anywhere' }}><PlayerName game={game} playerId={player.id} /></Typography>
              <Typography component="span">{p.count(kept, total)}</Typography>
              <Typography component="span" color={toChoose ? 'textPrimary' : 'textSecondary'}>
                {toChoose ? p.toChoose(kept + 1) : kept === total ? `${copy.symbols.tick} ${p.finished}` : p.waitingForCards}
              </Typography>
            </Box>
          )
        })}
      </Box>
    </Box>
  )
}

function Finishing({ game }: { game: Game }) {
  const { choosing } = game.twilight!
  const rows = [
    { title: p.stillToFinish, done: false, players: game.players.filter((player) => choosing.includes(player.id)) },
    { title: p.finished, done: true, players: game.players.filter((player) => !choosing.includes(player.id)) },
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
