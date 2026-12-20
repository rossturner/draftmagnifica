import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Menu, MenuItem, Stack, Typography, useMediaQuery, useTheme } from '@mui/material'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { boardBySlug } from '../../worker/map/boards.ts'
import { movesFrom } from '../../worker/map/moves.ts'
import { fitPrintedLanes, spaceKey } from '../../worker/map/spaces.ts'
import { tileById } from '../../worker/map/tiles.ts'
import { gapOf, measure, problemsIn, seatReports } from '../../worker/map/value.ts'
import { Layout } from '../components/Layout.tsx'
import { copy } from '../copy.ts'
import { BoardView } from '../map/BoardView.tsx'
import { ColouringSelect } from '../map/ColouringSelect.tsx'
import { readLink, starting, writeLink } from '../map/link.ts'
import { MapOptions } from '../map/MapOptions.tsx'
import { MapStrings } from '../map/MapStrings.tsx'
import { asides, type Colouring, seatColours, tileFinder } from '../map/scene.ts'
import { SeatsTable } from '../map/SeatsTable.tsx'
import { SystemInfo } from '../map/SystemInfo.tsx'
import { TilePicker } from '../map/TilePicker.tsx'
import { useBalance } from '../map/useBalance.ts'
import { beforeNew, remembered, type Session, useMapEditor, working } from '../map/useMapEditor.ts'
import { useSelection } from '../map/useSelection.ts'

const words = copy.map

type Opened = { session: Session; editing: boolean } | 'unreadable'

function open(search: string): Opened {
  const params = new URLSearchParams(search)
  const kept = remembered()
  const fresh = (slug: string | null): Opened => ({ session: beforeNew(kept, working(starting(slug))), editing: true })
  if (params.has('board')) return boardBySlug.has(params.get('board')!) ? fresh(params.get('board')) : 'unreadable'
  if (!params.has('spaces')) return kept ? { session: kept, editing: true } : fresh(null)
  const shared = readLink(search)
  if (!shared) return 'unreadable'
  if (kept && writeLink(kept.now) === writeLink(shared)) return { session: kept, editing: true }
  return { session: { now: working(shared), past: [] }, editing: false }
}

const namesMap = (search: string) => ['spaces', 'board'].some((name) => new URLSearchParams(search).has(name))

export function MapPage() {
  const { search } = useLocation()
  const navigate = useNavigate()
  const [written, setWritten] = useState<string | null>(null)
  const [visit, setVisit] = useState(() => ({ id: 0, search, opened: open(search) }))
  const editing = visit.opened !== 'unreadable' && visit.opened.editing
  if (search !== (written ?? visit.search) && (namesMap(search) || !editing)) {
    setVisit({ id: visit.id + 1, search, opened: open(search) })
    setWritten(null)
  }
  const write = useCallback((next: string) => {
    setWritten(next)
    void navigate({ search: next }, { replace: true })
  }, [navigate])
  if (visit.opened === 'unreadable') {
    return (
      <Layout>
        <Alert severity="error" sx={{ mb: 2 }}><strong>{words.unreadable.title}.</strong> {words.unreadable.body}</Alert>
        <Button variant="contained" onClick={() => void navigate('/map?board=6-standard', { replace: true })}>{words.startAgain}</Button>
      </Layout>
    )
  }
  const { session } = visit.opened
  return <Builder key={visit.id} session={session} editing={editing} onEdit={() => setVisit({ ...visit, opened: { session, editing: true } })} address={search} write={write} />
}

function Builder({ session, editing, onEdit, address, write }: { session: Session; editing: boolean; onEdit: () => void; address: string; write: (search: string) => void }) {
  const editor = useMapEditor(() => session, editing)
  const { now } = editor
  const { map, expansions, off, locked } = now
  const [seat, setSeat] = useState<number | null>(null)
  const [colouring, setColouring] = useState<Colouring>('none')
  const [dialog, setDialog] = useState<'picker' | 'options' | 'strings' | null>(null)
  const [note, setNote] = useState<{ text: string; rev: number | null } | null>(null)
  const message = note && (note.rev === null || note.rev === editor.rev) ? note.text : null
  const setMessage = useCallback((text: string | null) => setNote(text === null ? null : { text, rev: null }), [])
  const [copied, setCopied] = useState<string | null>(null)
  const [menu, setMenu] = useState<HTMLElement | null>(null)
  const wide = useMediaQuery(useTheme().breakpoints.up('md'), { noSsr: true })
  const [seatsOpen, setSeatsOpen] = useState(wide)
  const link = writeLink(now)

  useEffect(() => {
    if (editing && address !== link) write(link)
  }, [link, address, editing, write])

  if (note && note.rev === null) setNote({ ...note, rev: editor.rev })
  else if (note && note.rev !== editor.rev) setNote(null)

  const balance = useBalance(now, editor.rev, editor.change, editor.amend)

  const { spaces } = map
  const measured = useMemo(() => measure({ spaces, tiles: {}, homes: {} }), [spaces])
  const reports = useMemo(() => seatReports(map, new Set(off)), [map, off])
  const problems = useMemo(() => problemsIn(map.tiles, measured.near), [map.tiles, measured])
  const outside = Object.entries(map.tiles).filter(([, id]) => ![...expansions, 'base'].includes(tileById.get(id)!.expansion))
  const buildable = useMemo(() => fitPrintedLanes(spaces).buildable, [spaces])
  const find = tileFinder(map, expansions)
  const beside = asides(map, expansions)
  const everything = [...map.spaces.map(spaceKey), ...beside.map((a) => a.key)]
  const selection = useSelection(editor.rev, (key) => everything.includes(key))
  const { selected } = selection
  const space = map.spaces.find((s) => spaceKey(s) === selected)
  const tile = selected ? find(selected) : undefined
  const seats = space?.kind === 'system' ? measured.nearest.get(selected!) : undefined
  const owner = seats?.length ? { seats, moves: movesFrom(measured.near, spaceKey(measured.homes.find((h) => h.seat === seats[0])!)).get(selected!)! } : null
  const partners = (worm: string) => everything.filter((key) => key !== selected && find(key)?.worm.includes(worm)).map((key) => find(key)!)

  const select = (key: string | null) => {
    setMessage(null)
    const from = selection.swapFrom
    if (from && key && key !== from && map.spaces.some((s) => spaceKey(s) === key && s.kind === 'system')) {
      editor.swap(from, key)
      selection.select(key)
      return
    }
    selection.select(key)
    const chosen = map.spaces.find((s) => spaceKey(s) === key)
    setSeat(chosen?.kind === 'home' ? chosen.seat : null)
    if (editing && chosen?.kind === 'system' && !map.tiles[key!]) setDialog('picker')
  }
  const dealt = (keep: 'placed' | 'locked') => {
    const short = editor.deal(keep)
    setMessage(short ? words.short(short) : null)
    selection.select(null)
  }
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/map${link}`)
      setCopied(link)
    } catch {
      setMessage(words.notCopied)
    }
  }
  const pick = (action: () => void) => {
    setMenu(null)
    action()
  }
  const startAgain = () => {
    editor.change(() => working(starting(null)))
    selection.select(null)
    setSeat(null)
    setMessage(null)
  }
  const shown = reports.find((r) => r.seat === seat)

  return (
    <Layout>
      <Typography variant="h4" component="h1">{editing ? words.title : words.sharedTitle}</Typography>
      {!editing && <Typography color="text.secondary" sx={{ mt: 1 }}>{words.sharedHelp}</Typography>}
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, my: 2, alignItems: 'start' }}>
        {editing ? (
          <>
            <Button variant="contained" onClick={() => dealt('locked')}>{words.randomise}</Button>
            <Button variant="outlined" onClick={() => dealt('placed')}>{words.fill}</Button>
            <Button variant="outlined" onClick={balance.toggle}>{balance.running ? words.balancing : words.balance}</Button>
            <Button variant="outlined" onClick={editor.undo} disabled={!editor.canUndo}>{words.undo}</Button>
          </>
        ) : (
          <Button variant="contained" onClick={() => { editor.begin(); onEdit() }}>{words.edit}</Button>
        )}
        <Button variant="outlined" onClick={() => void copyLink()}>{copied === link ? words.copied : words.copyLink}</Button>
        <Button variant="outlined" aria-haspopup="menu" onClick={(event) => setMenu(event.currentTarget)}>{words.more}</Button>
        <Menu open={menu !== null} anchorEl={menu} onClose={() => setMenu(null)}>
          <MenuItem onClick={() => pick(() => setDialog('strings'))}>{words.strings}</MenuItem>
          {editing && <MenuItem onClick={() => pick(() => setDialog('options'))}>{words.options}</MenuItem>}
          {editing && <MenuItem onClick={() => pick(editor.clear)}>{words.clear}</MenuItem>}
          {editing && <MenuItem onClick={() => pick(startAgain)}>{words.startAgain}</MenuItem>}
        </Menu>
        <ColouringSelect value={colouring} onChange={setColouring} />
      </Stack>
      {!buildable && <Alert severity="warning" sx={{ mb: 2 }}>{copy.map.string.unbuildable}</Alert>}
      {message && <Alert severity="info" onClose={() => setMessage(null)} sx={{ mb: 2 }}>{message}</Alert>}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, height: { xs: '78vh', md: '74vh' }, minHeight: 420, gap: 1 }}>
        <Box sx={{ flex: 1, minHeight: 0, minWidth: 0 }}>
          <BoardView
            map={map}
            expansions={expansions}
            colouring={colouring}
            selected={selected}
            locked={locked}
            outlined={shown ? { keys: shown.systems, colour: seatColours[shown.seat % 9]! } : null}
            onSelect={select}
            reveal={selection.reveal}
            onDrop={editing ? (from, to) => { editor.swap(from, to); selection.select(to) } : undefined}
          />
        </Box>
        {(wide || selected) && (
          <Box component="aside" aria-label={words.info.panel} sx={{ width: { md: 320 }, maxHeight: { xs: '45%', md: 'none' }, overflowY: 'auto', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1, flexShrink: 0 }}>
            {selected ? (
              <SystemInfo
                tile={tile}
                owner={owner}
                partners={partners}
                taken={Object.entries(map.homes).filter(([other]) => space?.kind !== 'home' || Number(other) !== space.seat).map(([, id]) => id)}
                seat={space?.kind === 'home' ? space.seat : undefined}
                onFaction={editing && space?.kind === 'home' ? (id) => editor.seatFaction(space.seat, id) : undefined}
                actions={editing && space?.kind === 'system' ? {
                  locked: locked.includes(selected),
                  swapping: selection.swapFrom !== null,
                  onReplace: () => setDialog('picker'),
                  onSwap: selection.swapFrom ? selection.cancelSwap : selection.startSwap,
                  onRemove: () => editor.remove(selected),
                  onLock: () => editor.lock(selected),
                } : null}
              />
            ) : <Typography color="text.secondary">{words.info.nothing}</Typography>}
          </Box>
        )}
      </Box>
      {problems.length + outside.length > 0 && (
        <Alert severity="warning" sx={{ mt: 2 }}>
          <Typography sx={{ fontWeight: 600 }}>{words.problems.title(problems.length + outside.length)}</Typography>
          {problems.map((p) => <Box key={p.kind + p.between.join()}><Button size="small" color="inherit" onClick={() => { setMessage(null); selection.show(p.between[0]) }}>{`${words.problems[p.kind]}: ${p.between.map((key) => map.tiles[key]).join(', ')}`}</Button></Box>)}
          {outside.map(([key, id]) => <Box key={key}><Button size="small" color="inherit" onClick={() => { setMessage(null); selection.show(key) }}>{words.problems.outside(id)}</Button></Box>)}
        </Alert>
      )}
      <Accordion expanded={seatsOpen} onChange={(_, open) => setSeatsOpen(open)} slotProps={{ heading: { component: 'h2' } }} sx={{ mt: 2 }}>
        <AccordionSummary expandIcon={copy.symbols.expand}><Typography component="span" sx={{ fontWeight: 600 }}>{`${words.seats.title}. ${words.seats.gap(gapOf(reports.map((r) => r.value)))}`}</Typography></AccordionSummary>
        <AccordionDetails><SeatsTable reports={reports} off={off} chosen={seat} onChoose={(s) => setSeat(s === seat ? null : s)} /></AccordionDetails>
      </Accordion>
      {dialog === 'picker' && selected && (
        <TilePicker expansions={expansions} used={Object.values(map.tiles)} onPick={(id) => { editor.place(selected, id); setDialog(null) }} onClose={() => setDialog(null)} />
      )}
      {dialog === 'options' && <MapOptions now={now} onChange={editor.change} onClose={() => setDialog(null)} />}
      {dialog === 'strings' && (
        <MapStrings
          shared={now}
          onClose={() => setDialog(null)}
          onOpen={editing ? (read, sets) => { editor.change(() => working({ map: read.map, expansions: sets, off })); selection.select(null); setSeat(null); setDialog(null); setMessage(read.unread.length ? words.string.unread(read.unread) : null) } : null}
        />
      )}
    </Layout>
  )
}
