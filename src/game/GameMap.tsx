import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Card, CardContent, Dialog, DialogContent, Stack, Typography } from '@mui/material'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link as RouterLink } from 'react-router'
import { writeLink } from '../../worker/map/link.ts'
import { spaceKey } from '../../worker/map/spaces.ts'
import { gapOf, seatReports } from '../../worker/map/value.ts'
import { copy } from '../copy.ts'
import { useBusy } from '../live/busy.ts'
import { shortName } from '../factions/names.ts'
import { BoardView, type BoardViewProps } from '../map/BoardView.tsx'
import { ColouringSelect } from '../map/ColouringSelect.tsx'
import { type Colouring, colourOf, countOutside, systemsOn } from '../map/scene.ts'
import { SeatsTable } from '../map/SeatsTable.tsx'
import { SystemInfo } from '../map/SystemInfo.tsx'
import { ChooseLayout } from './ChooseLayout.tsx'
import { type DrawnMap, gameMap, mapEditing, recordOf, withFixed } from './gameMap.ts'
import { assigning, buildingMap, drafting, type Game, type GamePlayer, emblemOf, inTwilight, playerIn, systemModeOf } from './model.ts'
import { PlacedBy } from './PlacedBy.tsx'
import { PlayerIcon, PlayerName } from './PlayerName.tsx'
import { SeatingRing, SeatMark } from './SeatingRing.tsx'
import { TileList } from './TileList.tsx'
import { useResultName } from './useResultName.ts'
import { useSeatLabel } from './useSeatLabel.ts'

const t = copy.game.table
const words = copy.game.map

export function GameMapView({ drawn, colouring, selected, onSelect, height, outlined, controls, actions, boardSx, open, reveal }: Pick<BoardViewProps, 'reveal' | 'controls' | 'actions' | 'boardSx' | 'open' | 'colouring' | 'selected' | 'onSelect' | 'height' | 'outlined'> & { drawn: DrawnMap }) {
  return <BoardView named map={drawn.map} expansions={drawn.saved.expansions} seats={drawn.seats} placers={drawn.placers} colouring={colouring} selected={selected} onSelect={onSelect} height={height} outlined={outlined} controls={controls} actions={actions} boardSx={boardSx} open={open} reveal={reveal} />
}

function SeatRow({ game, player }: { game: Game; player: GamePlayer }) {
  const resultName = useResultName()
  const label = useSeatLabel(game, player)
  const shown = resultName(player.result)
  return (
    <Box component="li" aria-label={label} sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
      {(shown || drafting(game)) && <SeatMark game={game} player={player} size={32} />}
      <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.2 }}>{player.name}{player.id === game.me?.playerId ? t.you : ''}</Typography>
        {shown && <Typography variant="caption" sx={{ display: 'block', lineHeight: 1.2 }}>{shortName(shown)}</Typography>}
        {game.speakerPlayerId === player.id && <Typography variant="caption" color="primary" sx={{ display: 'block', fontWeight: 700, lineHeight: 1.2 }}>{t.speakerLabel}</Typography>}
      </Box>
    </Box>
  )
}

function SeatList({ game }: { game: Game }) {
  return (
    <Box component="ol" aria-label={t.seats} sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', columnGap: 2, rowGap: 1.25 }}>
      {game.players.filter((p) => p.seat !== null).map((player) => <SeatRow key={player.id} game={game} player={player} />)}
    </Box>
  )
}

function warningsFor(game: Game, drawn: DrawnMap | null): string[] {
  if (!drawn) return [words.unreadable]
  const { spaces, tiles } = drawn.map
  if (!game.map.fits) return [words.unfit(drawn.seats.length, game.players.length)]
  const { systems, lanes } = countOutside(drawn.map, drawn.saved.expansions)
  const unfilled = systemModeOf(game) === 'organiser' ? spaces.filter((s) => s.kind === 'system' && !tiles[spaceKey(s)]).length : 0
  return [...(systems + lanes ? [words.outside(systems, lanes)] : []), ...(unfilled ? [words.unfilled(unfilled)] : [])]
}

export function MapActions({ game, drawn, onEnlarge }: { game: Game; drawn: DrawnMap; onEnlarge: () => void }) {
  const editing = mapEditing(game)
  return (
    <>
      {game.map.fits && <Button variant="outlined" onClick={onEnlarge}>{words.enlarge}</Button>}
      {game.isOrganiser && editing !== 'closed' && <Button variant="outlined" component={RouterLink} to={`/game/${game.id}/map`}>{editing === 'layout' ? words.editLayout : words.edit}</Button>}
      {game.map.fits && <Button variant="outlined" component={RouterLink} to={`/map${writeLink({ ...drawn.saved, map: drawn.map, name: drawn.saved.name ?? game.title })}`}>{words.copy}</Button>}
    </>
  )
}

export function LargeMap({ game, drawn, onClose }: { game: Game; drawn: DrawnMap; onClose: () => void }) {
  const { saved, map, seats, placers } = drawn
  const [picked, setPicked] = useState<string | null>(null)
  const [seat, setSeat] = useState<number | null>(null)
  const [chosen, setChosen] = useState<Colouring>('none')
  const recorded = Object.keys(placers).length > 0
  const colouring = chosen === 'placer' && !recorded ? 'none' : chosen
  const reports = useMemo(() => seatReports(map, saved.weights), [map, saved.weights])
  const complete = map.spaces.every((space) => space.kind !== 'system' || map.tiles[spaceKey(space)])
  const gap = complete && systemModeOf(game) === 'organiser' ? `. ${copy.map.seats.gap(gapOf(reports.map((r) => r.value)))}` : ''
  const shown = reports.find((r) => r.seat === seat)
  const { find, keys, partners, homeSeat } = systemsOn(map, saved.expansions)
  const selected = picked && keys.includes(picked) ? picked : null
  const home = homeSeat(selected)
  const tile = selected ? find(selected) : undefined
  const owner = playerIn(game, home)
  const record = selected ? recordOf(game, selected, tile?.id) : undefined
  const iconOf = (at: number) => {
    const player = playerIn(game, at)
    return player && emblemOf(player) && player.result?.colourId ? <PlayerIcon player={player} /> : null
  }
  const select = (key: string | null) => {
    setPicked(key)
    const at = map.spaces.find((s) => spaceKey(s) === key)
    setSeat(at?.kind === 'home' ? at.seat : null)
  }
  const panel = useRef<HTMLElement>(null)
  const scrolled = useRef(0)
  const [listed, setListed] = useState<{ key: string } | null>(null)
  const [last, setLast] = useState<string | null>(null)
  useLayoutEffect(() => {
    if (panel.current) panel.current.scrollTop = selected ? 0 : scrolled.current
  }, [selected])
  const openListed = (key: string) => {
    setListed({ key })
    select(key)
  }
  const selectOnMap = (key: string | null) => {
    setListed(null)
    setLast(null)
    select(key)
  }
  const backToList = () => {
    setLast(selected)
    select(null)
  }
  return (
    <Dialog open fullScreen onClose={onClose} aria-labelledby="large-map">
      <DialogContent sx={{ p: { xs: 1.5, md: 2 } }}>
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
          <Typography id="large-map" variant="h5" component="h2">{words.title}</Typography>
          <Button onClick={onClose}>{words.close}</Button>
        </Stack>
        <ColouringSelect value={colouring} onChange={setChosen} placers={recorded} />
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, height: { xs: '70vh', md: 'calc(100vh - 210px)' }, minHeight: 420, gap: 1, mt: 1.5 }}>
          <Box sx={{ flex: 1, minHeight: 0, minWidth: 0 }}>
            <GameMapView drawn={drawn} colouring={colouring} selected={selected} onSelect={selectOnMap} reveal={listed} outlined={shown ? { systems: shown.systems, colour: colourOf(seats, shown.seat) } : null} />
          </Box>
          <Box component="aside" ref={panel} onScroll={() => { if (!selected) scrolled.current = panel.current!.scrollTop }} aria-label={selected ? copy.map.info.panel : words.tiles} sx={{ width: { md: 320 }, maxHeight: { xs: '45%', md: 'none' }, overflowY: 'auto', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1, flexShrink: 0 }}>
            {selected ? (
              <>
                <Button size="small" autoFocus={listed?.key === selected} onClick={backToList} sx={{ mb: 0.5, ml: -0.5 }}>{words.allTiles}</Button>
                <SystemInfo named tile={tile} partners={partners(selected)} expansions={saved.expansions} seat={home} player={owner && <PlayerName game={game} playerId={owner.id} />} record={record && <PlacedBy game={game} record={record} />} />
              </>
            ) : <TileList game={game} drawn={drawn} last={last} onChoose={openListed} />}
          </Box>
        </Box>
        <Accordion slotProps={{ heading: { component: 'h3' } }} sx={{ mt: 2 }}>
          <AccordionSummary expandIcon={copy.symbols.expand}><Typography component="span" sx={{ fontWeight: 600 }}>{copy.map.seats.title + gap}</Typography></AccordionSummary>
          <AccordionDetails><SeatsTable scored={complete} reports={reports} weights={saved.weights} chosen={seat} seats={seats} iconOf={iconOf} onChoose={(s) => setSeat(s === seat ? null : s)} onEdit={null} /></AccordionDetails>
        </Accordion>
      </DialogContent>
    </Dialog>
  )
}

export function MapCard({ game, height = 340 }: { game: Game; height?: number }) {
  const [enlarged, setEnlarged] = useState(false)
  const [choosing, setChoosing] = useState(false)
  useBusy(choosing)
  const drawn = useMemo(() => withFixed(gameMap(game), game), [game])
  const usable = game.map.fits ? drawn : null
  const seated = game.players.some((p) => p.seat !== null)
  const done = game.players.filter((p) => p.submitted).length
  const assigned = assigning(game)
  const drawnInStep = !!usable && buildingMap(game)
  return (
    <Card>
      <CardContent>
        <Typography variant="h5" component="h2" gutterBottom>{drawnInStep ? t.seats : words.title}</Typography>
        <Stack spacing={2}>
          {game.isOrganiser && warningsFor(game, drawn).map((text) => <Alert key={text} severity="warning">{text}</Alert>)}
          {usable && !drawnInStep && (
            <>
              {game.map.hidden && <Typography color="textSecondary">{inTwilight(game) ? words.hiddenTwilight : words.hidden}</Typography>}
              <GameMapView drawn={usable} height={height} controls="none" />
            </>
          )}
          {!drawnInStep && (usable || game.isOrganiser) && (
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
              {game.isOrganiser && !usable && <Button variant="contained" onClick={() => setChoosing(true)}>{words.chooseLayout}</Button>}
              {drawn && <MapActions game={game} drawn={drawn} onEnlarge={() => setEnlarged(true)} />}
            </Stack>
          )}
          {!(seated && usable) && (seated || game.setup !== 'milty' || inTwilight(game)) && <Typography color="textSecondary">{seated ? t.clockwise : inTwilight(game) ? t.fromCards : t.randomLater}</Typography>}
          {seated && (usable ? <SeatList game={game} /> : <SeatingRing game={game} />)}
          {seated && drafting(game) && game.setup !== 'milty' && (
            <Typography variant="body2" color="textSecondary">
              {!assigned && <span>{t.tick} </span>}
              <span>{(assigned ? t.progressAssigned : t.progress)(done, game.players.length)}</span>
            </Typography>
          )}
        </Stack>
        {choosing && <ChooseLayout game={game} onClose={() => setChoosing(false)} />}
        {enlarged && usable && <LargeMap game={game} drawn={usable} onClose={() => setEnlarged(false)} />}
      </CardContent>
    </Card>
  )
}
