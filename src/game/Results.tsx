import { Box, List, ListItem, Typography } from '@mui/material'
import { copy } from '../copy.ts'
import { FactionIcon } from '../factions/FactionIcon.tsx'
import { inSentence, shortName, useFactionName } from '../factions/names.ts'
import { sliceLetter, sliceOf } from '../milty/miltyModel.ts'
import { ownRow } from '../theme.ts'
import { type Game, ordinal } from './model.ts'

const r = copy.game.results

export function AssignedList({ game }: { game: Game }) {
  const name = useFactionName()
  const hand = game.method === 'dealt_sets'
  const milty = game.setup === 'milty'
  const players = [...game.players]
    .filter((p) => p.result)
    .sort((a, b) => milty ? a.seat! - b.seat! : (a.result!.priorityPosition ?? a.seat ?? 0) - (b.result!.priorityPosition ?? b.seat ?? 0))
  return (
    <List dense disablePadding aria-label={r.title}>
      {players.map((player) => {
        const { factionId, rankReceived } = player.result!
        const slice = milty ? sliceOf(game, player.id) : null
        const how = !factionId
          ? r.choosing
          : milty
            ? r.miltyHow(slice === null ? null : sliceLetter(slice), player.seat!)
            : game.method === 'assigned'
              ? r.byOrganiser
              : hand
                ? r.fromSelection
                : rankReceived
                  ? r.choice(ordinal(rankReceived))
                  : r.fromLeft
        const detail = factionId ? `${inSentence(name(factionId))}, ${how}` : how
        return (
          <ListItem
            key={player.id}
            aria-label={r.row(player.name, detail)}
            disableGutters
            divider
            sx={{ gap: 1.5, bgcolor: player.id === game.me?.playerId ? ownRow : 'transparent', px: 0.5 }}
          >
            <Typography sx={{ width: 80, fontWeight: 700 }}>{player.name}</Typography>
            {factionId && <FactionIcon factionId={factionId} />}
            <Box>
              {factionId && <Typography sx={{ fontWeight: 600, lineHeight: 1.2 }}>{shortName(name(factionId))}</Typography>}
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
