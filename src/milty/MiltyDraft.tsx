import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Chip, Stack, Typography, useMediaQuery, useTheme } from '@mui/material'
import { kindsOf } from '../../worker/milty/draft.ts'
import { type ReactNode, useId, useState } from 'react'
import { answer, api } from '../api.ts'
import { TabbedPage } from '../components/TabbedPage.tsx'
import { useTab } from '../components/useTab.ts'
import { copy } from '../copy.ts'
import { FactionIcon } from '../factions/FactionIcon.tsx'
import { shortName, useFactionName } from '../factions/names.ts'
import { BansList } from '../game/BanRank.tsx'
import { type Game, playerName } from '../game/model.ts'
import { PlayerName, PlayerSentence } from '../game/PlayerName.tsx'
import { PlayersCard } from '../game/PlayersCard.tsx'
import { SystemDialog } from '../game/SystemDialog.tsx'
import { useChange } from '../game/useChange.ts'
import { useBusy } from '../live/busy.ts'
import { GameDetails } from '../play/GameDetails.tsx'
import { Kings } from '../twilight/Kings.tsx'
import { Packs } from '../twilight/Packs.tsx'
import { canPick, type Kind, type Pick, sliceLetter, snake, takenBy, usePickLabel } from './miltyModel.ts'
import { MiltyPlayers } from './MiltyPlayers.tsx'
import { MiltySeats, useSeatsMap } from './MiltySeats.tsx'
import { PickConfirm } from './PickConfirm.tsx'
import { PickOrder } from './PickOrder.tsx'
import { SliceCard } from './SliceCard.tsx'

const words = copy.milty
const tabKeys = ['slices', 'seats', 'factions', 'players'] as const
const cardTabKeys = ['slices', 'packs', 'kings', 'map', 'players'] as const
const icons = {
  packs: 'M4 8l8-4 8 4-8 4zM4 12l8 4 8-4M4 16l8 4 8-4',
  kings: 'M4 18h16M5 18L3 7l5 4 4-7 4 7 5-4-2 11',
  map: 'M12 3l8 4.5v9L12 21l-8-4.5v-9z',
  slices: 'M12 12V3a9 9 0 0 1 7.8 13.5zM19.8 16.5A9 9 0 1 1 12 3',
  seats: 'M7 3v10h10V3M5 13h14M7 13v8M17 13v8',
  factions: 'M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6z',
  players: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5a6 6 0 0 1 3.5 5.5',
}

function TurnCard({ game, kinds, pickingFor, onPickFor }: { game: Game; kinds: readonly Kind[]; pickingFor: boolean; onPickFor: (on: boolean) => void }) {
  const { turn, order } = game.milty!
  if (!turn) return null
  const mine = turn.playerId === game.me?.playerId
  return (
    <Box>
      <Typography color="textSecondary">{words.pickOf(turn.position + 1, order.length * 3)}</Typography>
      <Typography variant="h6" component="p" role="status">{mine ? words.yourTurn : <PlayerSentence say={words.theirTurn} game={game} playerId={turn.playerId} />}</Typography>
      {kinds.length > 0 && <Typography>{!mine && words.confirm.for(playerName(game, turn.playerId)) + ' '}{words.choose(kinds.map((kind) => words.kindNames[kind]))}</Typography>}
      {game.isOrganiser && !mine && (
        <Button variant="outlined" onClick={() => onPickFor(!pickingFor)} sx={{ mt: 1.5 }}>{pickingFor ? words.confirm.cancel : words.pickFor(playerName(game, turn.playerId))}</Button>
      )}
    </Box>
  )
}

function NextPickers({ game }: { game: Game }) {
  const turn = game.milty!.turn
  if (!turn) return null
  const next = snake(game).slice(turn.position + 1, turn.position + 6)
  if (next.length === 0) return null
  return (
    <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
      <Typography variant="body2" color="textSecondary">{words.next}</Typography>
      {next.map((playerId, i) => <Chip key={i} size="small" variant="outlined" label={<PlayerName game={game} playerId={playerId} />} />)}
    </Stack>
  )
}

function Titled({ title, children }: { title: string; children: ReactNode }) {
  const heading = useId()
  return (
    <Box component="section" aria-labelledby={heading}>
      <Typography id={heading} variant="h6" component="h3" sx={{ mb: 1 }}>{title}</Typography>
      {children}
    </Box>
  )
}

function Slices({ game, columns, canTake, busy, onPick, onSystem }: { game: Game; columns: string; canTake: boolean; busy: boolean; onPick: (pick: Pick) => void; onSystem: (tile: string) => void }) {
  return (
    <Titled title={words.slices}>
      <Box sx={{ display: 'grid', gridTemplateColumns: columns, gap: 2 }}>
        {game.milty!.slices.map((_, index) => {
          const owner = takenBy(game, 'slice', index)
          const action = owner ? <Typography variant="body2" color="textSecondary">{words.takenBy(playerName(game, owner.id))}</Typography> : canTake ? <Box><Button size="small" variant="contained" disabled={busy} onClick={() => onPick({ kind: 'slice', slice: index })}>{words.take.slice(sliceLetter(index))}</Button></Box> : null
          return (
            <Box key={index} sx={{ opacity: owner ? 0.55 : 1 }}>
              <SliceCard game={game} index={index} onSystem={onSystem} action={action} />
            </Box>
          )
        })}
      </Box>
    </Titled>
  )
}

function Factions({ game, canTake, busy, onPick }: { game: Game; canTake: boolean; busy: boolean; onPick: (pick: Pick) => void }) {
  const name = useFactionName()
  const label = usePickLabel()
  return (
    <Titled title={words.factionsTitle}>
      <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 1.5 }}>
        {game.milty!.pool.map((factionId) => {
          const owner = takenBy(game, 'faction', factionId)
          const pick = { kind: 'faction', factionId } as const
          return (
            <Box key={factionId} component="li" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, opacity: owner ? 0.55 : 1 }}>
              <FactionIcon factionId={factionId} size={36} />
              {canTake && !owner ? (
                <Button variant="outlined" disabled={busy} onClick={() => onPick(pick)} sx={{ justifyContent: 'flex-start', textAlign: 'left' }}>{label(pick)}</Button>
              ) : (
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600, lineHeight: 1.2 }}>{shortName(name(factionId))}</Typography>
                  {owner && <Typography variant="caption" color="textSecondary">{words.takenBy(playerName(game, owner.id))}</Typography>}
                </Box>
              )}
            </Box>
          )
        })}
      </Box>
    </Titled>
  )
}

function Bans({ game }: { game: Game }) {
  if (!game.milty!.bans) return null
  return (
    <Accordion variant="outlined" disableGutters slotProps={{ heading: { component: 'h3' } }}>
      <AccordionSummary expandIcon={copy.symbols.expand}><Typography component="span" sx={{ fontWeight: 600 }}>{words.bans}</Typography></AccordionSummary>
      <AccordionDetails><BansList game={game} /></AccordionDetails>
    </Accordion>
  )
}

export function MiltyDraft({ game, intro }: { game: Game; intro: string }) {
  const wide = useMediaQuery(useTheme().breakpoints.up('md'), { noSsr: true })
  const change = useChange(game.id)
  const playersChange = useChange(game.id)
  const [pick, setPick] = useState<{ pick: Pick; position: number; playerId: string } | null>(null)
  const [system, setSystem] = useState<{ key: string } | { tile: string } | null>(null)
  const cards = kindsOf(game).includes('pack')
  const [tab, setTab] = useTab(cards ? cardTabKeys : tabKeys)
  useBusy(pick !== null)
  const milty = game.milty!
  const drawn = useSeatsMap(game)
  const busy = change.isPending
  const param = { gameId: game.id }
  const turn = milty.turn
  const [pickingFor, setPickingFor] = useState<number | null>(null)
  const kinds = canPick(game, pickingFor)
  const ask = (next: Pick) => {
    if (!turn || busy) return
    change.reset()
    setPick({ pick: next, position: turn.position, playerId: turn.playerId })
  }
  const send = ({ pick: chosen, position }: { pick: Pick; position: number }) => change.mutate(() => answer(api.games[':gameId'].milty.picks.$post({ param, json: { position, pick: chosen } })), { onSuccess: () => setPickingFor(null) })
  const takeBack = () => change.mutate(() => answer(api.games[':gameId'].milty.picks.undo.$post({ param, json: { position: milty.picks.length } })))
  const top = (
    <>
      {change.error && <Alert severity="error">{change.error.message}</Alert>}
      <TurnCard game={game} kinds={kinds} pickingFor={pickingFor !== null && pickingFor === turn?.position} onPickFor={(on) => setPickingFor(on && turn ? turn.position : null)} />
      {milty.canTakeBack && (
        <Box>
          <Button variant="outlined" disabled={change.isPending} onClick={takeBack}>{game.isOrganiser ? words.undo : words.takeBack}</Button>
        </Box>
      )}
    </>
  )
  const showTile = (tile: string) => setSystem({ tile })
  const seats = drawn && <MiltySeats game={game} drawn={drawn} wide={wide} kinds={kinds} busy={busy} onPick={ask} onSystem={(key) => setSystem({ key })} />
  const players = <MiltyPlayers game={game} wide={wide} />
  const packs = <Packs game={game} canTake={kinds.includes('pack')} busy={busy} onPick={(pack) => ask({ kind: 'pack', pack })} />
  const kings = <Kings game={game} canTake={kinds.includes('king')} busy={busy} onPick={(kingId) => ask({ kind: 'king', kingId })} />
  if (!turn) {
    return (
      <Stack spacing={3}>
        {top}
        <PickOrder game={game} />
        {players}
      </Stack>
    )
  }
  return (
    <>
      <TabbedPage title={game.title} label={words.tabsLabel} tabs={cards ? cardTabKeys : tabKeys} labels={words.tabs} icons={icons} tab={tab} onTab={setTab} tabsOnTop={wide} details={(close) => <GameDetails game={game} intro={intro} onClose={close} />}>
        <Stack spacing={2}>
          {top}
          <NextPickers game={game} />
          {{
            slices: <Slices game={game} columns={wide ? 'repeat(auto-fill, minmax(300px, 1fr))' : 'minmax(0, 1fr)'} canTake={kinds.includes('slice')} busy={busy} onPick={ask} onSystem={showTile} />,
            seats,
            map: seats,
            packs,
            kings,
            factions: <Stack spacing={2}><Factions game={game} canTake={kinds.includes('faction')} busy={busy} onPick={ask} /><Bans game={game} /></Stack>,
            players: (
              <Box sx={{ display: 'grid', gridTemplateColumns: wide && game.isOrganiser ? '7fr 5fr' : 'minmax(0, 1fr)', gap: 3, alignItems: 'start' }}>
                <Stack spacing={2} sx={{ minWidth: 0 }}><PickOrder game={game} />{players}</Stack>
                {game.isOrganiser && <PlayersCard game={game} change={playersChange} />}
              </Box>
            ),
          }[tab]}
        </Stack>
      </TabbedPage>
      {pick && <PickConfirm game={game} pick={pick.pick} playerId={pick.playerId} onConfirm={() => send(pick)} onClose={() => setPick(null)} />}
      {system && drawn && <SystemDialog game={game} drawn={drawn} at={system} onClose={() => setSystem(null)} />}
    </>
  )
}
