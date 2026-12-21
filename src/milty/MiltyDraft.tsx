import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Chip, Stack, Tab, Tabs, Typography, useMediaQuery, useTheme } from '@mui/material'
import { type ReactNode, useId, useState } from 'react'
import { answer, api } from '../api.ts'
import { copy } from '../copy.ts'
import { FactionIcon } from '../factions/FactionIcon.tsx'
import { shortName, useFactionName } from '../factions/names.ts'
import { BansList } from '../game/BanRank.tsx'
import { type Game, playerName } from '../game/model.ts'
import { PlayerName, PlayerSentence } from '../game/PlayerName.tsx'
import { SystemDialog } from '../game/SystemDialog.tsx'
import { useChange } from '../game/useChange.ts'
import { useBusy } from '../live/busy.ts'
import { acting, type Pick, sliceLetter, snake, takenBy, usePickLabel } from './miltyModel.ts'
import { MiltyPlayers } from './MiltyPlayers.tsx'
import { MiltySeats, useSeatsMap } from './MiltySeats.tsx'
import { PickConfirm } from './PickConfirm.tsx'
import { PickOrder } from './PickOrder.tsx'
import { SliceCard } from './SliceCard.tsx'

const words = copy.milty
type TabKey = keyof typeof words.tabs
const tabKeys: TabKey[] = ['slices', 'seats', 'factions', 'players']

function TurnCard({ game }: { game: Game }) {
  const { turn, order } = game.milty!
  if (!turn) return null
  const mine = turn.playerId === game.me?.playerId
  const actor = acting(game)
  return (
    <Box>
      <Typography color="textSecondary">{words.pickOf(turn.position + 1, order.length * 3)}</Typography>
      <Typography variant="h6" component="p" role="status">{mine ? words.yourTurn : <PlayerSentence say={words.theirTurn} game={game} playerId={turn.playerId} />}</Typography>
      {actor && <Typography>{words.choose(actor.needs.map((kind) => words.kindNames[kind]))}</Typography>}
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

function Slices({ game, columns, busy, onPick, onSystem }: { game: Game; columns: string; busy: boolean; onPick: (pick: Pick) => void; onSystem: (tile: string) => void }) {
  const canTake = !!acting(game)?.needs.includes('slice')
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

function Factions({ game, busy, onPick }: { game: Game; busy: boolean; onPick: (pick: Pick) => void }) {
  const name = useFactionName()
  const label = usePickLabel()
  const canTake = !!acting(game)?.needs.includes('faction')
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

function Panel({ id, tab, shown, children }: { id: string; tab: TabKey; shown: TabKey; children: ReactNode }) {
  return (
    <Box role="tabpanel" id={`${id}-${tab}-panel`} aria-labelledby={`${id}-${tab}`} hidden={tab !== shown} sx={{ pt: 2 }}>
      {tab === shown && children}
    </Box>
  )
}

export function MiltyDraft({ game }: { game: Game }) {
  const wide = useMediaQuery(useTheme().breakpoints.up('md'), { noSsr: true })
  const change = useChange(game.id)
  const [pick, setPick] = useState<{ pick: Pick; position: number; playerId: string } | null>(null)
  const [system, setSystem] = useState<{ key: string } | { tile: string } | null>(null)
  const [tab, setTab] = useState<TabKey>('slices')
  const tabs = useId()
  useBusy(pick !== null)
  const milty = game.milty!
  const drawn = useSeatsMap(game)
  const busy = change.isPending
  const param = { gameId: game.id }
  const turn = milty.turn
  const ask = (next: Pick) => {
    if (!turn || busy) return
    change.reset()
    setPick({ pick: next, position: turn.position, playerId: turn.playerId })
  }
  const send = ({ pick: chosen, position }: { pick: Pick; position: number }) => change.mutate(() => answer(api.games[':gameId'].milty.picks.$post({ param, json: { position, pick: chosen } })))
  const takeBack = () => change.mutate(() => answer(api.games[':gameId'].milty.picks.undo.$post({ param, json: { position: milty.picks.length } })))
  const top = (
    <>
      {change.error && <Alert severity="error">{change.error.message}</Alert>}
      <TurnCard game={game} />
      {milty.canTakeBack && (
        <Box>
          <Button variant="outlined" disabled={change.isPending} onClick={takeBack}>{game.isOrganiser ? words.undo : words.takeBack}</Button>
        </Box>
      )}
    </>
  )
  const showTile = (tile: string) => setSystem({ tile })
  const seats = drawn && <MiltySeats game={game} drawn={drawn} height={wide ? 360 : 300} busy={busy} onPick={ask} onSystem={(key) => setSystem({ key })} />
  const players = <MiltyPlayers game={game} wide={wide} />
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
      {wide ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: '7fr 5fr', gap: 3, alignItems: 'start' }}>
          <Stack spacing={3} sx={{ minWidth: 0 }}>
            {top}
            <PickOrder game={game} />
            <Slices game={game} columns="repeat(auto-fill, minmax(300px, 1fr))" busy={busy} onPick={ask} onSystem={showTile} />
            <Factions game={game} busy={busy} onPick={ask} />
          </Stack>
          <Stack spacing={3} sx={{ minWidth: 0 }}>
            {seats}
            <Titled title={words.playersTitle}>{players}</Titled>
            <Bans game={game} />
          </Stack>
        </Box>
      ) : (
        <Stack spacing={2}>
          {top}
          <NextPickers game={game} />
          <Box>
            <Tabs value={tab} onChange={(_, next: TabKey) => setTab(next)} variant="fullWidth" aria-label={words.tabsLabel} sx={{ borderBottom: 1, borderColor: 'divider' }}>
              {tabKeys.map((key) => <Tab key={key} value={key} label={words.tabs[key]} id={`${tabs}-${key}`} aria-controls={`${tabs}-${key}-panel`} sx={{ minWidth: 0, px: 0.5 }} />)}
            </Tabs>
            <Panel id={tabs} tab="slices" shown={tab}><Slices game={game} columns="minmax(0, 1fr)" busy={busy} onPick={ask} onSystem={showTile} /></Panel>
            <Panel id={tabs} tab="seats" shown={tab}>{seats}</Panel>
            <Panel id={tabs} tab="factions" shown={tab}><Stack spacing={2}><Factions game={game} busy={busy} onPick={ask} /><Bans game={game} /></Stack></Panel>
            <Panel id={tabs} tab="players" shown={tab}>{players}</Panel>
          </Box>
        </Stack>
      )}
      {pick && <PickConfirm game={game} pick={pick.pick} playerId={pick.playerId} onConfirm={() => send(pick)} onClose={() => setPick(null)} />}
      {system && drawn && <SystemDialog game={game} drawn={drawn} at={system} onClose={() => setSystem(null)} />}
    </>
  )
}
