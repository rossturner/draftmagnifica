import { Box, List, ListItem, Typography } from '@mui/material'
import { copy } from '../copy.ts'
import { inSentence, shortName } from '../factions/names.ts'
import { sliceLetter, sliceOf } from '../milty/miltyModel.ts'
import { ownRow } from '../theme.ts'
import { type Game, inTwilight, ordinal } from './model.ts'
import { ResultIcon } from './ResultIcon.tsx'
import { useResultName } from './useResultName.ts'

const r = copy.game.results

export function AssignedList({ game }: { game: Game }) {
  const resultName = useResultName()
  const hand = game.method === 'dealt_sets'
  const milty = game.setup === 'milty'
  const kings = inTwilight(game)
  const players = [...game.players]
    .filter((p) => p.result)
    .sort((a, b) => milty ? a.seat! - b.seat! : (a.result!.priorityPosition ?? a.seat ?? 0) - (b.result!.priorityPosition ?? b.seat ?? 0))
  return (
    <List dense disablePadding aria-label={kings ? r.kingsTitle : r.title}>
      {players.map((player) => {
        const { kingId, rankReceived } = player.result!
        const shown = resultName(player.result)
        const slice = milty ? sliceOf(game, player.id) : null
        const how = (() => {
          if (!shown) return r.choosing
          if (kingId) return r.kingHow(player.seat!)
          if (milty) return r.miltyHow(slice === null ? null : sliceLetter(slice), player.seat!)
          if (game.method === 'assigned') return r.byOrganiser
          if (hand) return r.fromSelection
          return rankReceived ? r.choice(ordinal(rankReceived)) : r.fromLeft
        })()
        const detail = shown ? `${inSentence(shown)}, ${how}` : how
        return (
          <ListItem
            key={player.id}
            aria-label={r.row(player.name, detail)}
            disableGutters
            divider
            sx={{ gap: 1.5, bgcolor: player.id === game.me?.playerId ? ownRow : 'transparent', px: 0.5 }}
          >
            <Typography sx={{ width: 80, fontWeight: 700 }}>{player.name}</Typography>
            <ResultIcon game={game} player={player} size={28} />
            <Box>
              {shown && <Typography sx={{ fontWeight: 600, lineHeight: 1.2 }}>{shortName(shown)}</Typography>}
              <Typography variant="caption" color="textSecondary" sx={{ display: 'block', '&::first-letter': { textTransform: 'uppercase' } }}>
                {how}
              </Typography>
            </Box>
          </ListItem>
        )
      })}
    </List>
  )
}
