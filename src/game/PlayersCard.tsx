import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControl,
  FormHelperText,
  IconButton,
  InputLabel,
  List,
  ListItem,
  Menu,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { type FocusEvent, useState } from 'react'
import { boards } from '../../worker/map/boards.ts'
import { answer, api } from '../api.ts'
import { Failed } from '../components/Loading.tsx'
import { copy } from '../copy.ts'
import { useBusy } from '../live/busy.ts'
import { useLinks } from '../queries.ts'
import { AskName, Confirm } from './dialogs.tsx'
import { gameMap } from './gameMap.ts'
import { assigning, drafting, type Game, type GamePlayer, hasFinished, hasPlacementChoice, inTwilight, miltyOf, playersLocked, seatsFromReveal } from './model.ts'
import { PlayerName } from './PlayerName.tsx'
import type { Change } from './useChange.ts'

const p = copy.game.players

function mapEffects(game: Game, players: number, needsSpeaker = false): string[] {
  const { own } = game.map
  if (!boards.some((board) => board.seats === players)) return []
  const willFit = !own || gameMap(game)?.seats.length === players
  return [
    ...(game.build ? [willFit && !needsSpeaker ? p.mapCleared : p.mapClearedOnly] : []),
    ...(willFit ? [] : [p.mapUnfit]),
    ...(own ? [] : [p.layoutChanges(players)]),
  ]
}

function removalEffects(game: Game, player: GamePlayer): string[] {
  const r = p.removal
  if (game.setup === 'milty') return [r.link]
  const waiting = game.players.filter((other) => !hasFinished(other))
  const choosing = game.players.filter((other) => other.result && !other.result.factionId)
  const lastToFinish =
    (drafting(game) && !assigning(game) && waiting.length === 1 && waiting[0]!.id === player.id) ||
    (game.stage === 'leftover' && choosing.length === 1 && choosing[0]!.id === player.id)
  const readyAtOnce =
    assigning(game) && !player.result?.colourId && game.players.every((other) => other.id === player.id || other.result?.colourId)
  const speaker = { random: r.speakerRandom, draft: r.speakerDraft, organiser: r.speakerOrganiser, table: null }[game.speakerMode]
  return [
    r.link,
    ...(player.seat !== null ? [r.seats] : []),
    ...(player.ban?.factionId ? [r.ban] : []),
    ...(lastToFinish ? [r.last] : []),
    ...(readyAtOnce ? [r.lastAssigned(game.systemMode === 'players')] : []),
    ...(player.result?.factionId ? [r.faction] : []),
    ...(game.speakerPlayerId === player.id && speaker ? [speaker] : []),
    ...mapEffects(game, game.players.length - 1, game.speakerPlayerId === player.id && game.speakerMode === 'organiser'),
  ]
}

function joiningEffect(game: Game): string[] {
  if (game.setup === 'milty') return game.stage === 'setting_up' ? [inTwilight(game) ? p.joining.twilightMiltyGrows : p.joining.miltyGrows] : [p.joining.miltyStarted]
  if (game.stage === 'setting_up') return []
  if (game.method === 'assigned') return [game.stage === 'ready' ? p.joining.assignedConfirmed : p.joining.assignedOpen]
  if (game.method === 'dealt_sets') return [p.joining.selection]
  if (game.stage === 'banning') return [p.joining.banning]
  if (game.stage === 'ranking') return [p.joining.ranking]
  return [p.joining.assigned]
}

function Seats({ game, change, pickOrder }: { game: Game; change: Change; pickOrder: boolean }) {
  const title = pickOrder ? copy.milty.pickOrder : p.seatsTitle
  const earlier = pickOrder ? p.pickOrderEarlier : p.earlier
  const later = pickOrder ? p.pickOrderLater : p.later
  const ids = game.players.map((player) => player.id)
  const [edited, setOrder] = useState<string[] | null>(null)
  const order = edited ? [...edited.filter((id) => ids.includes(id)), ...ids.filter((id) => !edited.includes(id))] : ids
  const changed = order.join() !== ids.join()
  if (edited && !changed) setOrder(null)
  useBusy(changed)
  const move = (index: number, by: number) => {
    const next = [...order]
    ;[next[index], next[index + by]] = [next[index + by]!, next[index]!]
    setOrder(next)
  }
  const name = (id: string) => game.players.find((player) => player.id === id)?.name ?? ''
  const save = () =>
    change.mutate(() => answer(api.games[':gameId'].seats.$put({ param: { gameId: game.id }, json: { playerIds: order } })))
  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant="h6" component="h3">
        {title}
      </Typography>
      <List dense disablePadding>
        {order.map((id, index) => (
          <ListItem key={id} disableGutters divider sx={{ gap: 1 }}>
            <Typography sx={{ width: 24, color: 'text.secondary' }}>{index + 1}</Typography>
            <Typography sx={{ flexGrow: 1 }}><PlayerName game={game} playerId={id} /></Typography>
            <IconButton size="small" aria-label={earlier(name(id))} disabled={index === 0} onClick={() => move(index, -1)}>
              {copy.symbols.up}
            </IconButton>
            <IconButton size="small" aria-label={later(name(id))} disabled={index === order.length - 1} onClick={() => move(index, 1)}>
              {copy.symbols.down}
            </IconButton>
          </ListItem>
        ))}
      </List>
      <Button size="small" variant="outlined" sx={{ mt: 1 }} onClick={save} disabled={change.isPending}>
        {pickOrder ? p.savePickOrder : p.saveSeats}
      </Button>
    </Box>
  )
}

export function PlayersCard({ game, change }: { game: Game; change: Change }) {
  const { data, error: linksError, refetch } = useLinks(game.id, game.isOrganiser)
  const [menu, setMenu] = useState<{ player: GamePlayer; anchor: HTMLElement } | null>(null)
  const [asking, setAsking] = useState<{ kind: 'rename' | 'replace' | 'reset' | 'remove' | 'add'; player?: GamePlayer } | null>(null)
  const [copied, setCopied] = useState<{ playerId: string; url: string } | null>(null)
  const [byHand, setByHand] = useState<string | null>(null)
  useBusy(asking !== null)
  const gameId = game.id
  const linkOf = (playerId: string) => data?.links.find((link) => link.playerId === playerId)?.url
  const run = (request: Parameters<Change['mutate']>[0]) => change.mutate(request)
  const copyLink = async (player: GamePlayer) => {
    const url = linkOf(player.id)
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setByHand(null)
      setCopied({ playerId: player.id, url })
    } catch {
      setCopied(null)
      setByHand(player.id)
    }
  }
  const pick = (kind: 'rename' | 'replace' | 'reset' | 'remove') => {
    setAsking({ kind, player: menu!.player })
    setMenu(null)
  }
  const handUrl = data?.links.find((link) => link.playerId === byHand)?.url
  const player = asking?.player
  const playing = !!game.play
  const miltySettings = miltyOf(game)
  const milty = !!miltySettings
  const locked = playersLocked(game)
  const seatsOpen = miltySettings
    ? game.stage === 'setting_up' && miltySettings.orderMode === 'manual'
    : !playing && !seatsFromReveal(game) && game.seatMode === 'manual' && (game.stage === 'setting_up' || (game.stage === 'ready' && game.systemMode === 'players' && !hasPlacementChoice(game)))
  const param = player ? { gameId, playerId: player.id } : null
  const close = () => setAsking(null)
  return (
    <Card component="section" aria-label={p.title}>
      <CardContent>
        <Typography variant="h5" component="h2" gutterBottom>
          {p.title}
        </Typography>
        {change.error && (
          <Alert severity="error" sx={{ mb: 1 }}>
            {change.error.message}
          </Alert>
        )}
        {linksError && (
          <Box sx={{ mb: 1 }}>
            <Failed error={linksError} retry={() => void refetch()} />
          </Box>
        )}
        {!game.me && (
          <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
            {p.playing}
          </Typography>
        )}
        <List dense disablePadding>
          {game.players.map((each) => (
            <ListItem key={each.id} aria-label={each.name} disableGutters divider sx={{ gap: 1, flexWrap: 'wrap' }}>
              <Typography sx={{ flexGrow: 1, fontWeight: 600 }}>
                <PlayerName game={game} playerId={each.id} />
                {game.me?.playerId === each.id && (
                  <Chip label={p.you} size="small" color="primary" variant="outlined" sx={{ ml: 1 }} />
                )}
              </Typography>
              {copied?.playerId === each.id && copied.url === linkOf(each.id) && (
                <Typography variant="caption" color="primary" role="status">
                  {p.copied}
                </Typography>
              )}
              {!linksError && (
                <Button size="small" disabled={!data} onClick={() => void copyLink(each)}>
                  {p.copy}
                </Button>
              )}
              <IconButton size="small" aria-label={p.more(each.name)} onClick={(event) => setMenu({ player: each, anchor: event.currentTarget })}>
                {copy.symbols.more}
              </IconButton>
              {byHand === each.id && handUrl && (
                <Box sx={{ width: '100%', pb: 1 }}>
                  <Typography variant="body2" sx={{ mb: 1 }}>
                    {p.copyByHand}
                  </Typography>
                  <TextField
                    fullWidth
                    size="small"
                    label={p.linkFor(each.name)}
                    value={handUrl}
                    slotProps={{ htmlInput: { readOnly: true, onFocus: (event: FocusEvent<HTMLInputElement>) => event.currentTarget.select() } }}
                  />
                </Box>
              )}
            </ListItem>
          ))}
        </List>
        {!playing && (
          <Stack direction="row" sx={{ mt: 1.5 }}>
            <Button size="small" variant="outlined" disabled={locked} onClick={() => setAsking({ kind: 'add' })}>
              {p.add}
            </Button>
            {locked && (
              <Typography variant="caption" color="textSecondary" sx={{ alignSelf: 'center', ml: 1.5 }}>
                {p.joining.miltyStarted}
              </Typography>
            )}
          </Stack>
        )}
        {seatsOpen && (
          <Seats game={game} change={change} pickOrder={milty} />
        )}
        {!playing && !milty && !seatsFromReveal(game) && game.speakerMode === 'organiser' && (
          <FormControl size="small" fullWidth sx={{ mt: 3 }} disabled={hasPlacementChoice(game)}>
            <InputLabel id="choose-speaker" shrink>
              {p.speaker}
            </InputLabel>
            <Select
              labelId="choose-speaker"
              label={p.speaker}
              displayEmpty
              notched
              value={game.speakerPlayerId ?? ''}
              onChange={(event) =>
                run(() => answer(api.games[':gameId'].speaker.$put({ param: { gameId }, json: { playerId: event.target.value } })))
              }
            >
              <MenuItem value="" disabled>
                {p.noSpeaker}
              </MenuItem>
              {game.players.map((each) => (
                <MenuItem key={each.id} value={each.id}>
                  {each.name}
                </MenuItem>
              ))}
            </Select>
            {hasPlacementChoice(game) && <FormHelperText>{p.speakerFixed}</FormHelperText>}
          </FormControl>
        )}
      </CardContent>
      <Menu anchorEl={menu?.anchor} open={!!menu} onClose={() => setMenu(null)}>
        <MenuItem onClick={() => pick('rename')}>{p.rename}</MenuItem>
        <MenuItem onClick={() => pick('replace')}>{p.replace}</MenuItem>
        <MenuItem onClick={() => pick('reset')}>{p.reset}</MenuItem>
        {!playing && !locked && <MenuItem onClick={() => pick('remove')}>{p.remove}</MenuItem>}
      </Menu>
      {asking?.kind === 'add' && (
        <AskName
          title={p.add}
          body={[...joiningEffect(game), ...(milty ? [] : mapEffects(game, game.players.length + 1))]}
          label={p.name}
          fallback={copy.form.player(game.players.length + 1)}
          confirm={p.addConfirm}
          onClose={close}
          onConfirm={(name) => run(() => answer(api.games[':gameId'].players.$post({ param: { gameId }, json: { name } })))}
        />
      )}
      {asking?.kind === 'rename' && player && param && (
        <AskName
          title={p.renameTitle(player.name)}
          label={p.name}
          initial={player.name}
          confirm={p.rename}
          onClose={close}
          onConfirm={(name) => run(() => answer(api.games[':gameId'].players[':playerId'].name.$put({ param, json: { name } })))}
        />
      )}
      {asking?.kind === 'replace' && player && param && (
        <AskName
          title={p.replaceTitle(player.name)}
          body={[p.replaceBody(player.name, inTwilight(game))]}
          label={p.newName}
          confirm={p.replace}
          onClose={close}
          onConfirm={(name) => run(() => answer(api.games[':gameId'].players[':playerId'].replace.$post({ param, json: { name } })))}
        />
      )}
      {asking?.kind === 'reset' && player && param && (
        <Confirm
          title={p.resetTitle(player.name)}
          body={[p.resetBody(player.name)]}
          confirm={p.reset}
          onClose={close}
          onConfirm={() => run(() => answer(api.games[':gameId'].players[':playerId']['reset-link'].$post({ param })))}
        />
      )}
      {asking?.kind === 'remove' && player && param && (
        <Confirm
          title={p.removeTitle(player.name)}
          body={removalEffects(game, player)}
          confirm={p.remove}
          danger
          onClose={close}
          onConfirm={() => run(() => answer(api.games[':gameId'].players[':playerId'].$delete({ param })))}
        />
      )}
    </Card>
  )
}
