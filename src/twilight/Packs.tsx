import { Box, Button, Stack, Typography } from '@mui/material'
import { copy } from '../copy.ts'
import { type Game, playerName } from '../game/model.ts'
import { acting, takenBy } from '../milty/miltyModel.ts'
import { CardIcon, PartsRow } from './CardParts.tsx'
import { useCardName } from './useCardName.ts'

const words = copy.milty

export function PackCards({ cards }: { cards: readonly string[] }) {
  const name = useCardName()
  return (
    <Stack component="ul" spacing={1} sx={{ p: 0, m: 0, listStyle: 'none' }}>
      {cards.map((card) => (
        <Box component="li" key={card} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 14px' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 150 }}>
            <CardIcon card={card} size={22} />
            <Typography variant="body2">{copy.twilight.card(name(card))}</Typography>
          </Box>
          <PartsRow priority={card} home={card} units={card} unitsBasis={160} />
        </Box>
      ))}
    </Stack>
  )
}

export function Packs({ game, busy, onPick }: { game: Game; busy: boolean; onPick: (pack: number) => void }) {
  const canTake = !!acting(game)?.needs.includes('pack')
  return (
    <Box>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 1.5 }}>
        {words.packsHelp}
      </Typography>
      <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))', gap: 1.5 }}>
        {game.twilight!.packs.map((cards, pack) => {
          const owner = takenBy(game, 'pack', pack)
          return (
            <Box component="li" key={pack} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1.75, opacity: owner ? 0.55 : 1 }}>
              <Typography variant="subtitle1" component="h4" sx={{ fontWeight: 700, mb: 1 }}>
                {words.pack(pack + 1)}
              </Typography>
              <PackCards cards={cards} />
              <Box sx={{ mt: 1.5 }}>
                {owner ? (
                  <Typography variant="body2" color="textSecondary">
                    {words.takenBy(playerName(game, owner.id))}
                  </Typography>
                ) : (
                  canTake && (
                    <Button size="small" variant="contained" disabled={busy} onClick={() => onPick(pack)}>
                      {words.take.pack(pack + 1)}
                    </Button>
                  )
                )}
              </Box>
            </Box>
          )
        })}
      </Box>
    </Box>
  )
}
