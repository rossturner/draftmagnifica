import { Box, Stack, Typography } from '@mui/material'
import { KELERES, kingById } from '../../worker/twilight/cards.ts'
import { copy } from '../copy.ts'
import { bySeat, type Game } from '../game/model.ts'
import { gold } from '../theme.ts'
import { PartsRow } from './CardParts.tsx'
import { KingIcon } from './KingIcon.tsx'

export function Revealed({ game }: { game: Game }) {
  const { revealed } = game.twilight!
  const t = copy.game.table
  const r = copy.twilight.revealed
  const seated = bySeat(game.players.filter((p) => p.seat !== null && revealed?.[p.id]))
  return (
    <Stack component="ol" aria-label={r.title} spacing={1} sx={{ p: 0, m: 0, listStyle: 'none' }}>
      {seated.map((player) => {
        const { kingId, homeId } = player.result!
        const cards = revealed![player.id]!
        return (
          <Box component="li" key={player.id} aria-label={r.row(player.seat!, player.name, kingById.get(kingId!)?.name ?? '')} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 18px', border: 1, borderColor: player.id === game.me?.playerId ? gold : 'divider', borderRadius: 1, px: 1.75, py: 1 }}>
            <Typography sx={{ width: 24, fontWeight: 700, color: gold }}>{player.seat}</Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 190 }}>
              <KingIcon kingId={kingId!} size={30} expansionIds={game.expansionIds} />
              <Box>
                <Typography sx={{ fontWeight: 700, lineHeight: 1.2 }}>{player.name}</Typography>
                <Typography variant="caption" color="textSecondary" sx={{ display: 'block', lineHeight: 1.2 }}>
                  {kingById.get(kingId!)?.name}
                  {game.speakerPlayerId === player.id ? `${copy.symbols.separator}${t.speakerLabel}` : ''}
                </Typography>
              </Box>
            </Box>
            <PartsRow priority={cards.priority} home={homeId ?? cards.home} units={cards.units} homeNote={cards.home === KELERES && copy.twilight.homeWas} priorityTitle={r.priority} />
          </Box>
        )
      })}
    </Stack>
  )
}
