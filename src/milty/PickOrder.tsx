import { Box, Chip, Typography } from '@mui/material'
import { copy } from '../copy.ts'
import type { Game } from '../game/model.ts'
import { PlayerName } from '../game/PlayerName.tsx'
import { snake, usePickText } from './miltyModel.ts'

const words = copy.milty

export function PickOrder({ game }: { game: Game }) {
  const { order, picks, turn } = game.milty!
  const text = usePickText()
  const all = snake(game)
  const rounds = [0, 1, 2].map((round) => all.slice(round * order.length, (round + 1) * order.length).map((playerId, i) => ({ playerId, position: round * order.length + i })))
  return (
    <Box component="section" aria-label={words.pickOrder}>
      <Typography variant="h6" component="h3" sx={{ mb: 1 }}>{words.pickOrder}</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 2 }}>
        {rounds.map((round, r) => (
          <Box key={r} component="ol" start={r * order.length + 1} sx={{ m: 0, pl: 3.5, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            {round.map(({ playerId, position }) => {
              const pick = picks[position]
              const now = turn?.position === position
              return (
                <Box key={position} component="li" sx={{ color: pick || now ? 'text.primary' : 'text.secondary' }}>
                  <Typography variant="body2" component="span" sx={{ fontWeight: now ? 700 : 400 }}><PlayerName game={game} playerId={playerId} /></Typography>
                  {pick && <Typography variant="body2" component="span" color="textSecondary">{copy.symbols.separator + text(pick)}</Typography>}
                  {now && <Chip size="small" color="primary" label={words.pickingNow} sx={{ ml: 1 }} />}
                </Box>
              )
            })}
          </Box>
        ))}
      </Box>
    </Box>
  )
}
