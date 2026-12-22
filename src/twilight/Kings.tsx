import { Box, Button, Typography } from '@mui/material'
import { kings } from '../../worker/twilight/cards.ts'
import { copy } from '../copy.ts'
import { type Game, playerName } from '../game/model.ts'
import { acting, takenBy } from '../milty/miltyModel.ts'
import { KingCard } from './KingRanking.tsx'

const words = copy.milty

export function Kings({ game, busy, onPick }: { game: Game; busy: boolean; onPick: (kingId: string) => void }) {
  const canTake = !!acting(game)?.needs.includes('king')
  return (
    <Box>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 1.5 }}>
        {words.kingsHelp}
      </Typography>
      <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: 1.25 }}>
        {kings.map((king) => {
          const owner = takenBy(game, 'king', king.id)
          return (
            <Box component="li" key={king.id} sx={{ display: 'flex', flexDirection: 'column', opacity: owner ? 0.55 : 1 }}>
              <KingCard
                kingId={king.id}
                expansionIds={game.expansionIds}
                action={
                  owner ? (
                    <Typography variant="body2" color="textSecondary">
                      {words.takenBy(playerName(game, owner.id))}
                    </Typography>
                  ) : (
                    canTake && (
                      <Button size="small" variant="outlined" disabled={busy} onClick={() => onPick(king.id)} sx={{ alignSelf: 'flex-start' }}>
                        {words.take.king(king.name)}
                      </Button>
                    )
                  )
                }
              />
            </Box>
          )
        })}
      </Box>
    </Box>
  )
}
