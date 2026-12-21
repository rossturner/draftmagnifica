import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  ListItem,
  Stack,
  Typography,
} from '@mui/material'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { answer, api } from '../api.ts'
import { copy } from '../copy.ts'
import { FactionIcon } from '../factions/FactionIcon.tsx'
import { inSentence, shortName, useColourName, useFactionName } from '../factions/names.ts'
import { useBusy } from '../live/busy.ts'
import { cinzel, playerColours } from '../theme.ts'
import { FactionGrid } from './FactionGrid.tsx'
import { type Game, myPlayer, numberWord, onlyOneLeft, playerName } from './model.ts'
import { AssignedList } from './Results.tsx'
import type { Change } from './useChange.ts'

const g = copy.game
const P = ({ children }: { children: string }) => <Typography sx={{ mb: 1.5 }}>{children}</Typography>

export function Refused({ change }: { change: Change }) {
  return change.error ? (
    <Alert severity="error" sx={{ mb: 2 }}>
      {change.error.message}
    </Alert>
  ) : null
}

export function BanEditor({
  game,
  playerId,
  change,
  initial,
  onDone,
}: {
  game: Game
  playerId: string
  change: Change
  initial?: string | null
  onDone?: () => void
}) {
  const [selected, setSelected] = useState<string | null>(initial ?? null)
  useBusy(selected !== (initial ?? null))
  const name = useFactionName()
  const own = playerId === game.me?.playerId
  const milty = game.setup === 'milty'
  const bannedByOthers = [...game.players.flatMap((p) => (p.id !== playerId && p.ban?.factionId ? [p.ban.factionId] : [])), ...game.removedPlayersBans]
  const send = (factionId: string | null) =>
    change.mutate(
      () => answer(api.games[':gameId'].players[':playerId'].ban.$put({ param: { gameId: game.id, playerId }, json: { factionId } })),
      { onSuccess: onDone },
    )
  return (
    <Box>
      {onlyOneLeft(game, playerId) && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {milty ? (own ? g.bans.lastMilty : g.bans.lastForMilty(playerName(game, playerId))) : own ? g.bans.last : g.bans.lastFor(playerName(game, playerId))}
        </Alert>
      )}
      <Refused change={change} />
      <FactionGrid game={game} unavailable={(id) => (milty && bannedByOthers.includes(id) ? g.grid.banned : null)} selected={selected ? [selected] : []} onSelect={setSelected} />
      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1, position: 'sticky', bottom: 0, py: 1.5, bgcolor: 'background.paper' }}>
        <Button variant="contained" disabled={!selected || change.isPending} onClick={() => send(selected)}>
          {selected ? g.bans.ban(inSentence(name(selected))) : g.bans.choose}
        </Button>
        <Button variant="outlined" disabled={change.isPending} onClick={() => send(null)}>
          {g.bans.decline}
        </Button>
      </Stack>
    </Box>
  )
}

export function Banning({ game, change }: { game: Game; change: Change }) {
  const [editing, setEditing] = useState(false)
  const name = useFactionName()
  const mine = game.me?.ban
  if (mine && !editing) {
    return (
      <Box>
        <P>{mine.factionId ? g.bans.banned(inSentence(name(mine.factionId))) : game.setup === 'milty' ? g.bans.declinedMilty : g.bans.declined}</P>
        <Button variant="outlined" size="small" onClick={() => setEditing(true)}>
          {g.bans.change}
        </Button>
      </Box>
    )
  }
  return (
    <Box>
      <P>{g.bans.what}</P>
      <P>{game.setup === 'milty' ? g.bans.whyMilty : g.bans.why}</P>
      <P>{game.setup === 'milty' ? g.bans.revealMilty : g.bans.reveal}</P>
      <BanEditor game={game} playerId={game.me!.playerId} change={change} initial={mine?.factionId} onDone={() => setEditing(false)} />
    </Box>
  )
}

export function BansList({ game }: { game: Game }) {
  const name = useFactionName()
  const bans = [
    ...game.players.flatMap((p) => (p.ban?.factionId ? [{ factionId: p.ban.factionId, by: g.bans.bannedBy(p.name) }] : [])),
    ...game.removedPlayersBans.map((factionId) => ({ factionId, by: g.bans.bannedByLeft })),
  ]
  const declined = game.players.filter((p) => p.ban && !p.ban.factionId).length
  return (
    <Box>
      <List dense disablePadding>
        {bans.map((ban) => (
          <ListItem key={ban.factionId + ban.by} disableGutters divider sx={{ gap: 1.5 }}>
            <FactionIcon factionId={ban.factionId} />
            <Box>
              <Typography sx={{ fontWeight: 600, lineHeight: 1.2 }}>{shortName(name(ban.factionId))}</Typography>
              <Typography variant="caption" color="textSecondary">
                {ban.by}
              </Typography>
            </Box>
          </ListItem>
        ))}
      </List>
      {declined > 0 && (
        <Typography variant="body2" color="textSecondary" sx={{ mt: 1.5 }}>
          {g.bans.didNotBan(declined)}
        </Typography>
      )}
    </Box>
  )
}

function Ranked({
  label,
  items,
  names,
  icon,
  onChange,
}: {
  label: string
  items: string[]
  names: (id: string) => string
  icon: (id: string) => ReactNode
  onChange: (items: string[]) => void
}) {
  const list = useRef<HTMLUListElement>(null)
  const refocus = useRef<string | null>(null)
  useEffect(() => {
    const target = refocus.current
    refocus.current = null
    if (target) list.current?.querySelector<HTMLElement>(`[data-rank="${target}"]`)?.focus()
  }, [items])
  const move = (index: number, by: number) => {
    const next = [...items]
    ;[next[index], next[index + by]] = [next[index + by]!, next[index]!]
    const end = by < 0 ? index + by === 0 : index + by === items.length - 1
    refocus.current = `${items[index]}:${end ? (by < 0 ? 'down' : 'up') : by < 0 ? 'up' : 'down'}`
    onChange(next)
  }
  const remove = (index: number) => {
    const neighbour = items[index + 1] ?? items[index - 1]
    refocus.current = neighbour ? `${neighbour}:remove` : null
    onChange(items.filter((_, at) => at !== index))
  }
  return (
    <List ref={list} dense disablePadding aria-label={label}>
      {items.map((id, index) => (
        <ListItem key={id} aria-label={g.ranking.item(index + 1, names(id))} disableGutters divider sx={{ gap: 1 }}>
          <Typography sx={{ width: 20, fontFamily: cinzel, fontWeight: 700, color: 'primary.main' }}>{index + 1}</Typography>
          {icon(id)}
          <Typography sx={{ flexGrow: 1 }}>{names(id)}</Typography>
          <IconButton size="small" data-rank={`${id}:up`} aria-label={g.ranking.up(names(id))} disabled={index === 0} onClick={() => move(index, -1)}>
            {copy.symbols.up}
          </IconButton>
          <IconButton size="small" data-rank={`${id}:down`} aria-label={g.ranking.down(names(id))} disabled={index === items.length - 1} onClick={() => move(index, 1)}>
            {copy.symbols.down}
          </IconButton>
          <IconButton size="small" data-rank={`${id}:remove`} aria-label={g.ranking.remove(names(id))} onClick={() => remove(index)}>
            {copy.symbols.remove}
          </IconButton>
        </ListItem>
      ))}
    </List>
  )
}

export function ColourChoice({
  game,
  own,
  colourIds,
  onChange,
}: {
  game: Game
  own: boolean
  colourIds: string[]
  onChange: (colourIds: string[]) => void
}) {
  const colourName = useColourName()
  if (game.colourMode !== 'players') return null
  const swatch = (id: string) => (
    <Box
      component="span"
      sx={{ width: 14, height: 14, borderRadius: '50%', bgcolor: playerColours[id], border: '1px solid rgba(255,255,255,0.6)', flexShrink: 0 }}
    />
  )
  const title = own ? g.ranking.coloursTitle : g.ranking.coloursTitleFor
  return (
    <Box sx={{ mb: 2 }}>
      <Typography variant="overline" color="primary" component="h4">
        {title}
      </Typography>
      <P>{own ? g.ranking.colours : g.ranking.coloursFor}</P>
      <Ranked label={title} items={colourIds} names={colourName} icon={swatch} onChange={onChange} />
      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1, mt: 1 }}>
        {game.colourIds
          .filter((id) => !colourIds.includes(id))
          .map((id) => (
            <Chip
              key={id}
              size="small"
              variant="outlined"
              icon={swatch(id)}
              label={colourName(id)}
              aria-label={g.ranking.addColour(colourName(id))}
              onClick={() => onChange([...colourIds, id])}
              sx={{ pl: 0.75 }}
            />
          ))}
      </Stack>
    </Box>
  )
}

export function RankEditor({
  game,
  playerId,
  change,
  initial,
  initialColours,
  onDone,
}: {
  game: Game
  playerId: string
  change: Change
  initial?: string[] | null
  initialColours?: string[]
  onDone?: () => void
}) {
  const [factionIds, setFactionIds] = useState<string[]>(initial ?? [])
  const [colourIds, setColourIds] = useState<string[]>(initialColours ?? [])
  useBusy(factionIds.join() !== (initial ?? []).join() || colourIds.join() !== (initialColours ?? []).join())
  const name = useFactionName()
  const own = playerId === game.me?.playerId
  const short = game.minimumRanking - factionIds.length
  const send = () =>
    change.mutate(
      () =>
        answer(
          api.games[':gameId'].players[':playerId'].ranking.$put({ param: { gameId: game.id, playerId }, json: { factionIds, colourIds } }),
        ),
      { onSuccess: onDone },
    )
  return (
    <Box>
      {onlyOneLeft(game, playerId) && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {own ? g.ranking.last : g.ranking.lastFor(playerName(game, playerId))}
        </Alert>
      )}
      <Refused change={change} />
      <Typography variant="overline" color="primary" component="h4">
        {own ? g.ranking.yours : g.ranking.theirs}
      </Typography>
      {factionIds.length === 0 && <Typography color="textSecondary">{own ? g.ranking.empty : g.ranking.emptyFor}</Typography>}
      <Ranked
        label={own ? g.ranking.yours : g.ranking.theirs}
        items={factionIds}
        names={(id) => shortName(name(id))}
        icon={(id) => <FactionIcon factionId={id} />}
        onChange={setFactionIds}
      />
      <Box sx={{ mt: 2 }}>
        <FactionGrid
          game={game}
          unavailable={(id) => (!game.factionIds.includes(id) ? g.grid.banned : factionIds.includes(id) ? (own ? g.grid.ranked : g.grid.rankedFor) : null)}
          selected={[]}
          onSelect={(id) => setFactionIds([...factionIds, id])}
        />
      </Box>
      <ColourChoice game={game} own={own} colourIds={colourIds} onChange={setColourIds} />
      <Box sx={{ position: 'sticky', bottom: 0, py: 1.5, bgcolor: 'background.paper' }}>
        <Button variant="contained" disabled={short > 0 || change.isPending} onClick={send}>
          {short > 0 ? g.ranking.more(short) : own ? g.ranking.submit : g.ranking.submitFor}
        </Button>
      </Box>
    </Box>
  )
}

export function Ranking({ game, change }: { game: Game; change: Change }) {
  const [editing, setEditing] = useState(false)
  const me = myPlayer(game)!
  const mine = game.me!
  if (mine.ranking && !editing) {
    return (
      <Box>
        <P>{g.ranking.submitted}</P>
        <Button variant="outlined" size="small" onClick={() => setEditing(true)}>
          {g.ranking.change}
        </Button>
      </Box>
    )
  }
  const standing = me.joinedAfterBans ? g.ranking.late : me.ban?.factionId ? g.ranking.banned : g.ranking.priority
  return (
    <Box>
      <P>{g.ranking.what(numberWord(game.minimumRanking))}</P>
      <P>{standing}</P>
      <RankEditor
        game={game}
        playerId={mine.playerId}
        change={change}
        initial={mine.ranking}
        initialColours={mine.colourRanking}
        onDone={() => setEditing(false)}
      />
    </Box>
  )
}

export function LeftoverEditor({ game, playerId, change, onDone }: { game: Game; playerId: string; change: Change; onDone?: () => void }) {
  const [selected, setSelected] = useState<string | null>(null)
  useBusy(selected !== null)
  const name = useFactionName()
  const holder = (factionId: string) => game.players.find((p) => p.result?.factionId === factionId)?.name
  const send = () =>
    change.mutate(
      () =>
        answer(
          api.games[':gameId'].players[':playerId'].pick.$put({
            param: { gameId: game.id, playerId },
            json: { factionId: selected!, colourIds: [] },
          }),
        ),
      { onSuccess: onDone },
    )
  return (
    <Box>
      <P>{g.leftover.final}</P>
      <Refused change={change} />
      <FactionGrid
        game={game}
        unavailable={(id) => {
          if (game.factionIds.includes(id)) return null
          const by = holder(id)
          return by ? g.grid.assignedTo(by) : g.grid.banned
        }}
        selected={selected ? [selected] : []}
        onSelect={setSelected}
      />
      <Box sx={{ position: 'sticky', bottom: 0, py: 1.5, bgcolor: 'background.paper' }}>
        <Button variant="contained" disabled={!selected || change.isPending} onClick={send}>
          {selected ? g.leftover.chooseFaction(inSentence(name(selected))) : g.leftover.choose}
        </Button>
      </Box>
    </Box>
  )
}

export function Leftover({ game, change }: { game: Game; change: Change }) {
  const mine = game.me
  if (mine && game.turnPlayerId === mine.playerId) {
    return (
      <Box>
        <P>{mine.ranking ? g.leftover.mine : g.leftover.mineLate}</P>
        <LeftoverEditor game={game} playerId={mine.playerId} change={change} />
      </Box>
    )
  }
  const turn = game.players.find((p) => p.id === game.turnPlayerId)
  return (
    <Box>
      <P>{g.leftover.waiting}</P>
      <AssignedList game={game} />
      {game.isOrganiser && turn && <ChooseFor game={game} name={turn.name} playerId={turn.id} change={change} />}
    </Box>
  )
}

function ChooseFor({ game, name, playerId, change }: { game: Game; name: string; playerId: string; change: Change }) {
  const [open, setOpen] = useState(false)
  const show = (next: boolean) => {
    change.reset()
    setOpen(next)
  }
  return (
    <Box sx={{ mt: 2 }}>
      <Button size="small" variant="outlined" onClick={() => show(true)}>
        {g.progress.enterFor(name)}
      </Button>
      <Dialog open={open} onClose={() => show(false)} aria-labelledby="choose-for" fullWidth maxWidth="md">
        <DialogTitle id="choose-for">{g.progress.enterTitle.leftover(name)}</DialogTitle>
        <DialogContent>
          <LeftoverEditor game={game} playerId={playerId} change={change} onDone={() => show(false)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => show(false)}>{g.progress.close}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
