import { Box, Chip, Typography } from '@mui/material'
import { copy } from '../copy.ts'
import type { Game } from '../game/model.ts'
import { PlayerName } from '../game/PlayerName.tsx'
import { snake, usePickText } from './miltyModel.ts'

const words = copy.milty

export function PickOrder({ game }: { game: Game }) {
  const { picks, turn } = game.milty!
  const text = usePickText()
  const all = snake(game)
  return (
    <Box component="section" aria-label={words.pickOrder}>
      <Typography variant="h6" component="h3" sx={{ mb: 1 }}>{words.pickOrder}</Typography>
      <Box component="ol" sx={{ m: 0, pl: 3.5, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' }, columnGap: 6, rowGap: 0.5 }}>
        {all.map((playerId, position) => {
          const pick = picks[position]
          const now = turn?.position === position
          return (
            <Box key={position} component="li" sx={{ color: pick || now ? 'text.primary' : 'text.secondary' }}>
              <Typography variant="body2" component="span" sx={{ fontWeight: now ? 700 : 400 }}><PlayerName game={game} playerId={playerId} /></Typography>
              {pick && <Typography variant="body2" component="span" color="textSecondary">{copy.symbols.separator + text(pick) + (pick.madeBy === 'site' ? copy.symbols.separator + words.automatic : '')}</Typography>}
              {now && <Chip size="small" color="primary" label={words.pickingNow} sx={{ ml: 1 }} />}
            </Box>
          )
        })}
      </Box>
    </Box>
  )
}
