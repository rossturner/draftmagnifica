import { Alert, AlertTitle, Box, Button, Chip, Radio, RadioGroup, Stack, Typography } from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Fragment, type ReactNode, useId, useMemo, useState } from 'react'
import { offers, openSpaces, rings } from '../../worker/map/build.ts'
import { homeTilesOf, neighbours } from '../../worker/map/moves.ts'
import { tileById } from '../../worker/map/tiles.ts'
import { answer, api } from '../api.ts'
import { copy } from '../copy.ts'
import { useBusy } from '../live/busy.ts'
import { systemName } from '../map/labels.ts'
import { SystemTile } from '../map/SystemTile.tsx'
import { keys } from '../queries.ts'
import { systemsOn } from '../map/scene.ts'
import { chosenTile, paper } from '../theme.ts'
import { Confirm } from './dialogs.tsx'
import { LargeMap } from './GameMap.tsx'
import { type DrawnMap, gameMap } from './gameMap.ts'
import { type Game, mapFinished, playerName, spliceBegun } from './model.ts'
import { PlayerName, PlayerSentence } from './PlayerName.tsx'
import { clearOfSticky, handOfSize, placeBar } from './stepLayout.ts'
import { StepMap, WaitingMap } from './StepMap.tsx'
import { SystemDialog } from './SystemDialog.tsx'
import type { Change } from './useChange.ts'
import { type Placing as PlacingState, turnKey, useErrorUntilNextTurn } from './usePlacing.ts'

const words = copy.game.place

type Build = NonNullable<Game['build']>
type Turn = NonNullable<Build['turn']>

function SystemCard({ id, nameId }: { id: string; nameId?: string }) {
  const { name, note } = systemName(tileById.get(id)!)
  return (
    <>
      <SystemTile id={id} named />
      <Box id={nameId} sx={{ mt: 0.5, textAlign: 'center', overflowWrap: 'anywhere' }}>
        <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.25 }}>{name}</Typography>
        {note && <Typography variant="caption" color="textSecondary" sx={{ display: 'block', lineHeight: 1.25 }}>{note}</Typography>}
      </Box>
    </>
  )
}

function SystemHand({ label, held, usable, chosen, onChoose }: { label: ReactNode; held: readonly string[]; usable: ReadonlySet<string>; chosen: string | null; onChoose: (tile: string) => void }) {
  const id = useId()
  return (
    <Box>
      <Typography id={id} variant="body2" sx={{ fontWeight: 700, mb: 1 }}>{label}</Typography>
      <RadioGroup aria-labelledby={id} value={chosen ?? ''} onChange={(event) => onChoose(event.target.value)} sx={handOfSize(held.length)}>
        {held.map((tile) => {
          const disabled = !usable.has(tile)
          return (
            <Box key={tile} component="label" sx={{ position: 'relative', p: 0.75, border: 1, borderColor: chosen === tile ? 'primary.main' : 'divider', borderRadius: 1, bgcolor: chosen === tile ? chosenTile : 'transparent', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.4 : 1 }}>
              <Radio value={tile} disabled={disabled} size="small" sx={{ p: 0, position: 'absolute', top: 2, left: 2, zIndex: 1, '& input': clearOfSticky }} slotProps={{ input: { 'aria-labelledby': `${id}-${tile}` } }} />
              <SystemCard id={tile} nameId={`${id}-${tile}`} />
            </Box>
          )
        })}
      </RadioGroup>
    </Box>
  )
}

function Message({ game, turn, others, besideRex }: { game: Game; turn: Turn; others: number; besideRex: boolean }) {
  const { passing } = game.build!
  if (turn.extra) return <Typography>{words.extra(besideRex)}</Typography>
  if (!passing) return <Typography>{words.choose}</Typography>
  const mine = turn.playerId === game.me?.playerId
  const player = { game, playerId: turn.playerId }
  return (
    <Alert severity="info" role="note">
      <AlertTitle sx={{ fontWeight: 700 }}>{mine ? words.different : <PlayerSentence say={words.differentFor} {...player} />}</AlertTitle>
      {mine ? words.wantMost : <PlayerSentence say={words.wantMostFor} {...player} />} <PlayerSentence say={(name) => words.handedTo(others, name)} game={game} playerId={passing.toPlayerId} />
    </Alert>
  )
}

function Placing({ game, change, refusal, drawn, turn, held, onEnlarge }: { game: Game; onEnlarge: () => void; change: Change; refusal: Error | null; drawn: DrawnMap; turn: Turn; held: readonly string[] }) {
  const { map } = drawn
  const { position } = game.build!
  const [tile, setTile] = useState<string | null>(null)
  const [key, setKey] = useState<string | null>(null)
  useBusy(tile !== null || key !== null)
  const near = useMemo(() => neighbours(map.spaces), [map.spaces])
  const ringsHere = useMemo(() => rings(map.spaces, near), [map.spaces, near])
  const open = openSpaces(ringsHere, map.tiles)
  const allowed = offers(held, open, { ...homeTilesOf(map), ...map.tiles }, near)
  const usable = new Set(allowed.map((offer) => offer.tile))
  const chosen = held.length === 1 ? held[0]! : tile && usable.has(tile) ? tile : null
  const spaces = [...new Set(allowed.filter((offer) => !chosen || offer.tile === chosen).map((offer) => offer.key))]
  const space = key && spaces.includes(key) ? key : null
  const [details, setDetails] = useState<{ key: string } | { tile: string } | null>(null)
  const { find } = systemsOn(map, drawn.saved.expansions)
  const select = (at: string | null) => {
    if (!at) return
    if (spaces.includes(at)) setKey(at)
    else if (find(at)) setDetails({ key: at })
  }
  const place = () => change.mutate(() => answer(api.games[':gameId'].map.placements.$post({ param: { gameId: game.id }, json: { position, tile: chosen!, key: space! } })))
  const mine = turn.playerId === game.me?.playerId
  return (
    <Stack spacing={2}>
      <StepMap stays game={game} drawn={drawn} selected={space} open={spaces} onSelect={select} onEnlarge={onEnlarge} />
      <Stack spacing={2}>
        <Message game={game} turn={turn} others={held.length - 1} besideRex={!!open[0] && !!ringsHere[0]?.includes(open[0])} />
        <Box>
          <SystemHand label={turn.extra ? words.extraSystem : mine ? words.hand : <PlayerSentence say={words.handOf} game={game} playerId={turn.playerId} />} held={held} usable={usable} chosen={chosen} onChoose={setTile} />
          <Box sx={{ ...placeBar, bgcolor: paper }}>
            {refusal && <Alert severity="error" sx={{ mb: 1 }}>{refusal.message}</Alert>}
            <Stack direction="row" sx={{ gap: 1 }}>
              <Button variant="contained" disabled={!chosen || !space || change.isPending} onClick={place} sx={{ flexGrow: { xs: 1, sm: 0 } }}>{words.place}</Button>
              {chosen && <Button variant="outlined" onClick={() => setDetails({ tile: chosen })}>{words.details}</Button>}
            </Stack>
          </Box>
        </Box>
      </Stack>
      {details && <SystemDialog game={game} drawn={drawn} at={details} onClose={() => setDetails(null)} />}
    </Stack>
  )
}

function useHandOf(game: Game) {
  const client = useQueryClient()
  const turn = turnKey(game)
  const request = useMutation({
    mutationFn: (_asked: Game) => answer<{ playerId: string; position: number; held: string[] }>(api.games[':gameId'].map.hand.$get({ param: { gameId: game.id } })),
    onSettled: (hand, _error, asked) => {
      if (!hand || `${hand.position} ${hand.playerId}` !== turnKey(asked)) void client.invalidateQueries({ queryKey: keys.game(game.id) })
    },
  })
  const { data, variables } = request
  const current = data && variables === game && `${data.position} ${data.playerId}` === turn
  const error = useErrorUntilNextTurn(request.error, turn, variables && turnKey(variables))
  return { held: current ? data.held : null, show: () => request.mutate(game), forget: request.reset, error, isPending: request.isPending }
}

function Building({ game, change, refusal, build, handOf }: { game: Game; change: Change; refusal: Error | null; build: Build; handOf: ReturnType<typeof useHandOf> }) {
  const [asking, setAsking] = useState(false)
  const [enlarged, setEnlarged] = useState(false)
  useBusy(asking)
  const drawn = useMemo(() => gameMap(game), [game])
  const { turn, hand, position, total, next } = build
  if (!turn) return null
  const mine = turn.playerId === game.me?.playerId
  const name = playerName(game, turn.playerId)
  const held = mine ? hand : handOf.held
  const placing = drawn && held
  const error = refusal ?? handOf.error
  const ask = () => {
    change.reset()
    setAsking(true)
  }
  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h6" component="p" role="status">{mine ? words.yourTurn : <PlayerSentence say={words.waiting} game={game} playerId={turn.playerId} />}</Typography>
        <Typography color="textSecondary">{words.progress(position, total)}</Typography>
        {turn.twice && <Typography>{mine ? words.twice : <PlayerSentence say={words.twiceFor} game={game} playerId={turn.playerId} />}</Typography>}
      </Box>
      {next.length > 0 && (
        <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="body2" color="textSecondary">{words.next}</Typography>
          {next.map(({ playerId, afterHandover }, i) => (
            <Fragment key={i}>
              {afterHandover && <Chip size="small" color="primary" label={words.handsPassed} />}
              <Chip size="small" variant="outlined" label={<PlayerName game={game} playerId={playerId} />} />
            </Fragment>
          ))}
        </Stack>
      )}
      {!drawn && <Alert severity="warning">{copy.game.map.unreadable}</Alert>}
      {error && !placing && <Alert severity="error">{error.message}</Alert>}
      {placing && <Placing key={turnKey(game)} game={game} change={change} refusal={refusal} drawn={drawn} turn={turn} held={held} onEnlarge={() => setEnlarged(true)} />}
      {drawn && !held && <WaitingMap game={game} drawn={drawn} onEnlarge={() => setEnlarged(true)} />}
      {drawn && game.isOrganiser && !mine && !held && (
        <Box>
          <Button variant="outlined" disabled={handOf.isPending || change.isPending} onClick={ask}>{words.placeFor(name)}</Button>
        </Box>
      )}
      {!held && hand && hand.length > 0 && (
        <Box>
          <Typography variant="body2" sx={{ fontWeight: 700, mb: 1 }}>{words.hand}</Typography>
          <Box component="ul" aria-label={words.hand} sx={{ ...handOfSize(hand.length), listStyle: 'none', p: 0, m: 0 }}>
            {hand.map((tile) => <Box key={tile} component="li" sx={{ p: 0.75 }}><SystemCard id={tile} /></Box>)}
          </Box>
        </Box>
      )}
      {enlarged && drawn && <LargeMap game={game} drawn={drawn} onClose={() => setEnlarged(false)} />}
      {asking && (
        <Confirm
          title={words.placeForTitle(name)}
          body={[turn.extra ? words.placeForExtra(name) : words.placeForBody(name)]}
          confirm={turn.extra ? words.showSystem : words.showHand}
          onClose={() => setAsking(false)}
          onConfirm={handOf.show}
        />
      )}
    </Stack>
  )
}

export function PlaceSystems({ game, placing: { change, refusal } }: { game: Game; placing: PlacingState }) {
  const [restarting, setRestarting] = useState(false)
  const handOf = useHandOf(game)
  useBusy(restarting)
  const { build, isOrganiser } = game
  const param = { gameId: game.id }
  if (!build) return <Typography>{isOrganiser && game.waitingFor ? words.needs[game.waitingFor] : words.needsOrganiser}</Typography>
  const undo = () => change.mutate(() => answer(api.games[':gameId'].map.placements.last.$delete({ param, json: { position: build.position } })))
  const restart = () => {
    handOf.forget()
    change.mutate(() => answer(api.games[':gameId'].map.restart.$post({ param })))
  }
  return (
    <Stack spacing={2}>
      {mapFinished(game) ? <Typography>{build.position === build.total ? words.complete : words.stopped}</Typography> : <Building game={game} change={change} refusal={refusal} build={build} handOf={handOf} />}
      {(build.canUndo || isOrganiser) && (
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
          {build.canUndo && <Button variant="outlined" disabled={change.isPending} onClick={undo}>{isOrganiser ? words.undo : words.takeBack}</Button>}
          {isOrganiser && <Button variant="outlined" disabled={change.isPending} onClick={() => setRestarting(true)}>{words.restart}</Button>}
        </Stack>
      )}
      {restarting && <Confirm title={words.restartTitle} body={[words.restartBody, ...(spliceBegun(game) ? [words.restartKeepsSplice] : [])]} confirm={words.restart} phrase={words.restartPhrase} danger onClose={() => setRestarting(false)} onConfirm={restart} />}
    </Stack>
  )
}
