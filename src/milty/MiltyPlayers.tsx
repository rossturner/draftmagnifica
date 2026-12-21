import { Box, Card, CardContent, Chip, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { sliceValue } from '../../worker/milty/value.ts'
import { copy } from '../copy.ts'
import { FactionIcon } from '../factions/FactionIcon.tsx'
import { shortName, useFactionName } from '../factions/names.ts'
import type { Game, GamePlayer } from '../game/model.ts'
import { factionOf, pickOf, sliceLetter, sliceOf } from './miltyModel.ts'

const words = copy.milty

function Faction({ game, player }: { game: Game; player: GamePlayer }) {
  const name = useFactionName()
  const factionId = factionOf(game, player.id)
  if (!factionId) return <Typography variant="body2" color="textSecondary">{words.none.faction}</Typography>
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <FactionIcon factionId={factionId} size={24} />
      <Typography variant="body2">{shortName(name(factionId))}</Typography>
    </Box>
  )
}

function Slice({ game, player }: { game: Game; player: GamePlayer }) {
  const slice = sliceOf(game, player.id)
  if (slice === null) return <Typography variant="body2" color="textSecondary">{words.none.slice}</Typography>
  return <Typography variant="body2">{words.slice(sliceLetter(slice))}{copy.symbols.separator}{sliceValue(game.milty!.slices[slice]!, game.milty!.style).toFixed(1)}</Typography>
}

function Seat({ game, player }: { game: Game; player: GamePlayer }) {
  const pick = pickOf(game, player.id, 'seat')
  if (pick?.kind !== 'seat') return <Typography variant="body2" color="textSecondary">{words.none.seat}</Typography>
  return <Typography variant="body2">{words.seat(pick.seat + 1)}</Typography>
}

function Name({ game, player }: { game: Game; player: GamePlayer }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
      <Typography variant="body2" sx={{ fontWeight: 700 }}>{player.name}{player.id === game.me?.playerId ? copy.game.table.you : ''}</Typography>
      {game.milty!.turn?.playerId === player.id && <Chip size="small" color="primary" label={words.pickingNow} />}
    </Box>
  )
}

export function MiltyPlayers({ game, wide }: { game: Game; wide: boolean }) {
  const order = game.milty!.order
  const players = order.flatMap((id) => game.players.filter((p) => p.id === id))
  if (wide) {
    return (
      <Table size="small" aria-label={words.playersTitle}>
        <TableHead>
          <TableRow>
            <TableCell>{words.columns.player}</TableCell>
            <TableCell>{words.columns.faction}</TableCell>
            <TableCell>{words.columns.slice}</TableCell>
            <TableCell>{words.columns.seat}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {players.map((player) => (
            <TableRow key={player.id}>
              <TableCell component="th" scope="row"><Name game={game} player={player} /></TableCell>
              <TableCell><Faction game={game} player={player} /></TableCell>
              <TableCell><Slice game={game} player={player} /></TableCell>
              <TableCell><Seat game={game} player={player} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    )
  }
  return (
    <Stack component="ul" aria-label={words.playersTitle} spacing={1.5} sx={{ listStyle: 'none', p: 0, m: 0 }}>
      {players.map((player) => (
        <Card key={player.id} component="li" variant="outlined">
          <CardContent>
            <Stack spacing={0.75}>
              <Name game={game} player={player} />
              <Faction game={game} player={player} />
              <Slice game={game} player={player} />
              <Seat game={game} player={player} />
            </Stack>
          </CardContent>
        </Card>
      ))}
    </Stack>
  )
}
