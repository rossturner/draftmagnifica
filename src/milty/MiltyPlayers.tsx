import { Box, Card, CardContent, Chip, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { sliceValue } from '../../worker/milty/value.ts'
import { kindsOf } from '../../worker/milty/draft.ts'
import { kingById } from '../../worker/twilight/cards.ts'
import { copy } from '../copy.ts'
import { FactionIcon } from '../factions/FactionIcon.tsx'
import { shortName, useFactionName } from '../factions/names.ts'
import type { Game, GamePlayer } from '../game/model.ts'
import { KingIcon } from '../twilight/KingIcon.tsx'
import { factionOf, type Kind, kingOf, packOf, pickOf, sliceLetter, sliceOf } from './miltyModel.ts'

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

function Pack({ game, player }: { game: Game; player: GamePlayer }) {
  const pack = packOf(game, player.id)
  if (pack === null) return <Typography variant="body2" color="textSecondary">{words.none.pack}</Typography>
  return <Typography variant="body2">{words.pack(pack + 1)}</Typography>
}

function King({ game, player }: { game: Game; player: GamePlayer }) {
  const kingId = kingOf(game, player.id)
  if (!kingId) return <Typography variant="body2" color="textSecondary">{words.none.king}</Typography>
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <KingIcon kingId={kingId} size={24} expansionIds={game.expansionIds} />
      <Typography variant="body2">{kingById.get(kingId)!.name}</Typography>
    </Box>
  )
}

const cells: Record<Kind, typeof Faction> = { faction: Faction, slice: Slice, seat: Seat, pack: Pack, king: King }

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
  const kinds = kindsOf(game)
  const players = order.flatMap((id) => game.players.filter((p) => p.id === id))
  if (wide) {
    return (
      <Table size="small" aria-label={words.playersTitle}>
        <TableHead>
          <TableRow>
            <TableCell>{words.columns.player}</TableCell>
            {kinds.map((kind) => <TableCell key={kind}>{words.columns[kind]}</TableCell>)}
          </TableRow>
        </TableHead>
        <TableBody>
          {players.map((player) => (
            <TableRow key={player.id}>
              <TableCell component="th" scope="row"><Name game={game} player={player} /></TableCell>
              {kinds.map((kind) => { const Cell = cells[kind]; return <TableCell key={kind}><Cell game={game} player={player} /></TableCell> })}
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
              {kinds.map((kind) => { const Cell = cells[kind]; return <Cell key={kind} game={game} player={player} /> })}
            </Stack>
          </CardContent>
        </Card>
      ))}
    </Stack>
  )
}
