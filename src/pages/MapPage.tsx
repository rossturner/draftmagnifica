import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Link, Menu, MenuItem, Stack, Typography, useMediaQuery, useTheme } from '@mui/material'
import { type MouseEvent, type ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { Link as RouterLink, Navigate, useLocation, useNavigate } from 'react-router'
import { sameShape } from '../../worker/draft/map.ts'
import { type Board, boardBySlug, boardOf } from '../../worker/map/boards.ts'
import { emptyPositions, laneKinds, moveHome, setSpace } from '../../worker/map/reshape.ts'
import { fitPrintedLanes, type GameMap, spaceKey } from '../../worker/map/spaces.ts'
import { gapOf, limitsBroken, measure, problemsIn, seatReports } from '../../worker/map/value.ts'
import { answer, api, ApiError } from '../api.ts'
import { Layout } from '../components/Layout.tsx'
import { SignInButtons } from '../components/SignInButtons.tsx'
import { copy } from '../copy.ts'
import { Confirm } from '../game/dialogs.tsx'
import type { MapEditing } from '../game/gameMap.ts'
import { useBusy } from '../live/busy.ts'
import { BoardTable } from '../map/BoardTable.tsx'
import { BoardView } from '../map/BoardView.tsx'
import { ColouringSelect } from '../map/ColouringSelect.tsx'
import { readLink, readSaved, type Shared, starting, tidyName, writeLink, writeSaved } from '../../worker/map/link.ts'
import { MapName, NameDialog } from '../map/MapName.tsx'
import { MapOptions } from '../map/MapOptions.tsx'
import { MapStrings } from '../map/MapStrings.tsx'
import { colourOf, type Colouring, isOutside, type MapSeat, systemsOn } from '../map/scene.ts'
import { SeatScoring } from '../map/SeatScoring.tsx'
import { SeatsTable } from '../map/SeatsTable.tsx'
import { ShapePanel, type Tool } from '../map/ShapePanel.tsx'
import { SystemInfo } from '../map/SystemInfo.tsx'
import { TilePicker } from '../map/TilePicker.tsx'
import { useBalance } from '../map/useBalance.ts'
import { beforeNew, remembered, type Session, useMapEditor, type Working, working } from '../map/useMapEditor.ts'
import { useSelection } from '../map/useSelection.ts'
import { keys, type SavedMap, useMaps, useMe } from '../queries.ts'

const words = copy.map

type Opened = { session: Session; editing: boolean } | 'unreadable' | 'none'

function open(search: string): Opened {
  const params = new URLSearchParams(search)
  const kept = remembered()
  const fresh = (board: Board): Opened => ({ session: beforeNew(kept, working(starting(board))), editing: true })
  if (params.has('board')) {
    const board = boardBySlug.get(params.get('board')!)
    return board ? fresh(board) : 'unreadable'
  }
  if (!params.has('spaces')) return kept ? { session: kept, editing: true } : 'none'
  const shared = readLink(search)
  if (!shared) return 'unreadable'
  const saved = params.get('saved')
  if (saved) {
    const content = readSaved(search)!
    if (kept?.now.id === saved && writeSaved(kept.now) === writeSaved(content)) return { session: kept, editing: true }
    return { session: beforeNew(kept, working(content, saved)), editing: true }
  }
  if (kept && writeLink(kept.now) === writeLink(shared)) return { session: kept, editing: true }
  return { session: { now: working(shared), past: [] }, editing: false }
}

const namesMap = (search: string) => ['spaces', 'board'].some((name) => new URLSearchParams(search).has(name))

export function MapPage() {
  const { search } = useLocation()
  const navigate = useNavigate()
  const [written, setWritten] = useState<string | null>(null)
  const [visit, setVisit] = useState(() => ({ id: 0, search, opened: open(search) }))
  const editing = typeof visit.opened === 'object' && visit.opened.editing
  if (search !== (written ?? visit.search) && (namesMap(search) || !editing)) {
    setVisit({ id: visit.id + 1, search, opened: open(search) })
    setWritten(null)
  }
  const write = useCallback((next: string) => {
    setWritten(next)
    void navigate({ search: next }, { replace: true })
  }, [navigate])
  if (visit.opened === 'none') return <Navigate to="/boards" replace />
  if (visit.opened === 'unreadable') {
    return (
      <Layout>
        <Alert severity="error" sx={{ mb: 2 }}><strong>{words.unreadable.title}.</strong> {words.unreadable.body}</Alert>
        <Button variant="contained" component={RouterLink} to="/boards">{words.chooseLayout}</Button>
      </Layout>
    )
  }
  const { session } = visit.opened
  return <Builder key={visit.id} session={session} editing={editing} onEdit={() => setVisit({ ...visit, opened: { session, editing: true } })} address={search} write={write} />
}

export type BuilderGame = { title: string; back: string; changed?: boolean; status?: ReactNode; mode: MapEditing; withHomes: (map: GameMap) => GameMap; seatsOn: (map: GameMap) => MapSeat[]; save: (link: string) => Promise<unknown> }

export function Builder({ session, editing = true, onEdit, address, write, game }: { session: Session; editing?: boolean; onEdit?: () => void; address?: string; write?: (search: string) => void; game?: BuilderGame }) {
  const editor = useMapEditor(() => session, editing, !game)
  const layoutOnly = game?.mode === 'layout'
  const navigate = useNavigate()
  const { now } = editor
  const { map, expansions, weights, locked } = now
  const [seat, setSeat] = useState<number | null>(null)
  const [colouring, setColouring] = useState<Colouring>('none')
  const [dialog, setDialog] = useState<'picker' | 'options' | 'scoring' | 'strings' | 'name' | 'copy' | 'signIn' | 'leave' | null>(null)
  const [copies, setCopies] = useState<Record<string, Pick<Working, 'id' | 'name'>>>({})
  const mine = { ...now, ...copies[now.id] }
  const keepCopy = (copy: Pick<Working, 'id' | 'name'>) => setCopies((kept) => ({ ...kept, [now.id]: copy }))
  const [note, setNote] = useState<{ text: string; rev: number | null } | null>(null)
  const message = note && (note.rev === null || note.rev === editor.rev) ? note.text : null
  const setMessage = useCallback((text: string | null) => setNote(text === null ? null : { text, rev: null }), [])
  const [tool, setTool] = useState<Tool>({ kind: 'system', lane: laneKinds[0]!.tile })
  const [shaping, setShaping] = useState(layoutOnly)
  const [copied, setCopied] = useState<string | null>(null)
  const [menu, setMenu] = useState<HTMLElement | null>(null)
  const wide = useMediaQuery(useTheme().breakpoints.up('md'), { noSsr: true })
  const [seatsOpen, setSeatsOpen] = useState(wide)
  const link = writeLink(now)

  useEffect(() => {
    if (editing && address !== link) write?.(link)
  }, [link, address, editing, write])

  if (note && note.rev === null) setNote({ ...note, rev: editor.rev })
  else if (note && note.rev !== editor.rev) setNote(null)

  const { data: me } = useMe()
  const client = useQueryClient()
  const savedAs = useMaps(!!me?.organiser).data?.maps.find((m) => m.id === mine.id)?.link
  const upToDate = savedAs === writeSaved(mine)
  const saving = useMutation({
    mutationFn: async (map: Working) => {
      const put = (mapId: string) => answer<SavedMap>(api.maps[':mapId'].$put({ param: { mapId }, json: { link: writeSaved(map) } }))
      try {
        return await put(map.id)
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 404) throw error
        const id = crypto.randomUUID()
        const saved = await put(id)
        if (game) keepCopy({ id, name: map.name })
        else editor.amend((now) => (now.id === map.id ? { ...now, id } : now))
        return saved
      }
    },
    onSuccess: (saved) => {
      client.setQueryData<{ maps: SavedMap[] }>(keys.maps, (old) => ({ maps: [saved, ...(old?.maps ?? []).filter((m) => m.id !== saved.id)] }))
      void client.invalidateQueries({ queryKey: keys.maps })
      if (!editing) keep()
      if (game) setMessage(words.game.savedToMaps)
    },
    onError: (error) => {
      if (game || !(error instanceof ApiError) || error.status !== 403) return
      void client.invalidateQueries({ queryKey: keys.me })
      setDialog('signIn')
    },
  })
  const sending = useMutation({ mutationFn: (send: () => Promise<unknown>) => send() })
  const unsaved = !!game && writeSaved(now) !== writeSaved(session.now)
  useBusy(unsaved)
  const saveToGame = ({ save, back }: BuilderGame) => {
    if (!unsaved) return void navigate(back)
    if (balance.running) balance.toggle()
    sending.mutate(() => save(writeSaved(now)), { onSuccess: () => void navigate(back) })
  }
  const keep = () => {
    editor.begin()
    onEdit?.()
  }

  const balance = useBalance(now, editor.rev, editor.change, editor.amend)

  const { spaces } = map
  const board = useMemo(() => boardOf(spaces), [spaces])
  const measured = useMemo(() => measure({ spaces, tiles: {}, homes: map.homes }), [spaces, map.homes])
  const seatsOn = game?.seatsOn
  const seats = useMemo(() => seatsOn?.(map), [seatsOn, map])
  const reports = useMemo(() => seatReports(map, weights), [map, weights])
  const problems = useMemo(() => problemsIn(map.tiles, measured), [map.tiles, measured])
  const uneven = useMemo(() => (map.spaces.every((s) => s.kind !== 'system' || map.tiles[spaceKey(s)]) ? limitsBroken(map) : []), [map])
  const seatName = (n: number) => seats?.[n]?.name ?? words.seat(n + 1)
  const outside = Object.entries(map.tiles).filter(([, id]) => isOutside(expansions)(id))
  const buildable = useMemo(() => fitPrintedLanes(spaces).buildable, [spaces])
  const positions = useMemo(() => (shaping ? emptyPositions(spaces) : []), [shaping, spaces])
  const { find, keys: everything, partners, homeSeat } = systemsOn(map, expansions)
  const selection = useSelection(editor.rev, (key) => everything.includes(key))
  const { selected } = selection
  const space = map.spaces.find((s) => spaceKey(s) === selected)
  const tile = selected ? find(selected) : undefined

  const reshape = (update: (map: GameMap) => GameMap) => editor.reshape((m) => {
    const next = update(m)
    return game && next !== m ? game.withHomes(next) : next
  })
  const moving = shaping && tool.kind === 'home' && space?.kind === 'home'
  const shape = (key: string | null) => {
    if (!key || key === '0,0') return selection.select(null)
    const [q, r] = key.split(',').map(Number) as [number, number]
    const there = map.spaces.find((s) => spaceKey(s) === key)
    if (tool.kind === 'home') {
      if (moving) reshape((m) => moveHome(m, selected!, key))
      else if (there?.kind === 'home') return selection.select(key)
      else reshape((m) => setSpace(m, { q, r }, { kind: 'home' }))
    } else if (tool.kind === 'lane') {
      const turns = there?.kind === 'lane' && laneKinds.find((k) => k.tile === tool.lane)!.same.includes(there.tile)
      reshape((m) => setSpace(m, { q, r }, turns ? { kind: 'lane', tile: there.tile, turn: (there.turn + 1) % 6 } : { kind: 'lane', tile: tool.lane, turn: 0 }))
    } else reshape((m) => setSpace(m, { q, r }, tool.kind === 'remove' ? null : { kind: 'system' }))
    selection.select(null)
  }
  const shapeLayout = (on: boolean) => {
    if (balance.running) balance.toggle()
    setShaping(on)
    selection.select(null)
    setSeat(null)
    setMessage(null)
  }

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
  const startSaving = () => {
    saving.reset()
    if (game && !savedAs) setDialog('copy')
    else if (!game && me && !me.organiser) setDialog('signIn')
    else if (mine.name) saving.mutate(mine)
    else setDialog('name')
  }
  const saveNamed = (name: string, id: string) => {
    const next = { ...now, name: tidyName(name), id }
    if (game) keepCopy({ id, name: next.name })
    else editor.change(() => next)
    saving.mutate(next)
  }
  const openImported = (opened: Shared, unread: string[]) => {
    selection.select(null)
    setSeat(null)
    setDialog(null)
    if (game?.mode === 'systems' && !sameShape(opened.map.spaces, spaces)) return setMessage(words.game.otherLayout)
    const taken = game ? { ...opened, expansions, map: game.withHomes({ ...opened.map, tiles: layoutOnly ? {} : opened.map.tiles }) } : opened
    editor.change(() => working(taken))
    setMessage(unread.length ? words.string.unread(unread) : null)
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
  const shown = reports.find((r) => r.seat === seat)

  return (
    <Layout>
      <Box inert={sending.isPending}>
        <MapName name={game?.title ?? now.name} fallback={editing ? words.title : words.sharedTitle} onChange={editing && !game ? editor.rename : null} />
        <Typography sx={{ mt: 1 }}>{words.layout}{board ? (game ? copy.boards.name(board) : <Link component={RouterLink} to={`/boards/${board.slug}`}>{copy.boards.name(board)}</Link>) : copy.boards.custom(measured.homes.length)}</Typography>
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, my: 2, alignItems: 'start' }}>
          {game && (layoutOnly || !shaping) && (
            <>
              <Button variant="contained" disabled={sending.isPending} onClick={() => saveToGame(game)}>{sending.isPending ? words.saving : words.game.save}</Button>
              <Button component={RouterLink} to={game.back} onClick={(event: MouseEvent) => { if (unsaved) { event.preventDefault(); setDialog('leave') } }}>{copy.form.back}</Button>
            </>
          )}
          {shaping ? (
            <>
              {!layoutOnly && <Button variant="contained" onClick={() => shapeLayout(false)}>{words.shape.done}</Button>}
              <Button variant="outlined" onClick={editor.undo} disabled={!editor.canUndo}>{words.undo}</Button>
            </>
          ) : editing ? (
            <>
              <Button variant={game ? 'outlined' : 'contained'} onClick={() => dealt('locked')}>{words.randomise}</Button>
              <Button variant="outlined" onClick={() => dealt('placed')}>{words.fill}</Button>
              <Button variant="outlined" onClick={balance.toggle}>{balance.running ? words.balancing : words.balance}</Button>
              <Button variant="outlined" onClick={editor.undo} disabled={!editor.canUndo}>{words.undo}</Button>
            </>
          ) : (
            <Button variant="contained" onClick={keep}>{words.edit}</Button>
          )}
          {!game && !shaping && <Button variant={savedAs && !upToDate ? 'contained' : 'outlined'} disabled={saving.isPending} onClick={startSaving}>{saving.isPending ? words.saving : upToDate ? words.saved : words.save}</Button>}
          {!game && !shaping && <Button variant="outlined" onClick={() => void copyLink()}>{copied === link ? words.copied : words.copyLink}</Button>}
          {(layoutOnly || !shaping) && <Button variant="outlined" aria-haspopup="menu" onClick={(event) => setMenu(event.currentTarget)}>{words.more}</Button>}
          <Menu open={menu !== null} anchorEl={menu} onClose={() => setMenu(null)}>
            {game && <MenuItem disabled={saving.isPending} onClick={() => pick(startSaving)}>{words.game.saveToMaps}</MenuItem>}
            {savedAs && <MenuItem onClick={() => pick(() => setDialog('copy'))}>{words.saveAsNew}</MenuItem>}
            {editing && (!game || game.mode === 'everything') && <MenuItem onClick={() => pick(() => shapeLayout(true))}>{words.changeLayout}</MenuItem>}
            {editing && !game && <MenuItem component={RouterLink} to="/boards">{words.anotherLayout}</MenuItem>}
            {editing && !layoutOnly && <MenuItem onClick={() => pick(() => setDialog('options'))}>{words.options}</MenuItem>}
            {editing && !layoutOnly && <MenuItem onClick={() => pick(() => setDialog('scoring'))}>{words.scoring.title}</MenuItem>}
            <MenuItem onClick={() => pick(() => setDialog('strings'))}>{words.strings}</MenuItem>
            {editing && !layoutOnly && <MenuItem onClick={() => pick(editor.clear)}>{words.clear}</MenuItem>}
          </Menu>
          <ColouringSelect value={colouring} onChange={setColouring} />
        </Stack>
        {game?.status}
        {game?.changed && <Alert severity="warning" sx={{ mb: 2 }}>{copy.live.mapChanged}</Alert>}
        {!buildable && <Alert severity="warning" sx={{ mb: 2 }}>{copy.map.string.unbuildable}</Alert>}
        {sending.error && <Alert severity="error" onClose={() => sending.reset()} sx={{ mb: 2 }}>{sending.error.message}</Alert>}
        {saving.error && dialog !== 'signIn' && <Alert severity="error" onClose={() => saving.reset()} sx={{ mb: 2 }}>{saving.error.message}</Alert>}
        {message && <Alert severity="info" onClose={() => setMessage(null)} sx={{ mb: 2 }}>{message}</Alert>}
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, height: { xs: '78vh', md: 'min(92vh, 920px)' }, minHeight: 420, gap: 1 }}>
          <Box sx={{ flex: 1, minHeight: 0, minWidth: 0 }}>
            <BoardView
              map={map}
              seats={seats}
              expansions={expansions}
              colouring={colouring}
              selected={selected}
              locked={locked}
              shaping={shaping}
              positions={positions}
              outlined={shown ? { systems: shown.systems, colour: colourOf(seats, shown.seat) } : null}
              onSelect={shaping ? shape : select}
              reveal={selection.reveal}
              onDrop={editing && !shaping ? (from, to) => { editor.swap(from, to); selection.select(to) } : undefined}
            />
          </Box>
          {(wide || selected || shaping) && (
            <Box component="aside" aria-label={shaping ? words.shape.title : words.info.panel} sx={{ width: { md: 320 }, maxHeight: { xs: '45%', md: 'none' }, overflowY: 'auto', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1, flexShrink: 0 }}>
              {shaping ? <ShapePanel map={map} tool={tool} moving={moving} onTool={(next) => { setTool(next); selection.select(null) }} onChange={(update) => { reshape(update); selection.select(null) }} /> : selected ? (
                <SystemInfo
                  tile={tile}
                  partners={partners(selected)}
                  expansions={expansions}
                  taken={Object.entries(map.homes).filter(([other]) => space?.kind !== 'home' || Number(other) !== space.seat).map(([, id]) => id)}
                  seat={homeSeat(selected)}
                  player={seats?.[homeSeat(selected) ?? -1]?.name ?? undefined}
                  onFaction={editing && !game && space?.kind === 'home' ? (id) => editor.seatFaction(space.seat, id) : undefined}
                  actions={editing && space?.kind === 'system' ? {
                    locked: locked.includes(selected),
                    swapping: selection.swapFrom !== null,
                    onReplace: () => setDialog('picker'),
                    onSwap: selection.swapFrom ? selection.cancelSwap : selection.startSwap,
                    onRemove: () => editor.remove(selected),
                    onLock: () => editor.lock(selected),
                  } : null}
                />
              ) : <Typography color="textSecondary">{words.info.nothing}</Typography>}
            </Box>
          )}
        </Box>
        {problems.length + outside.length > 0 && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            <Typography sx={{ fontWeight: 600 }}>{words.problems.title(problems.length + outside.length)}</Typography>
            {problems.map((p) => <Box key={p.kind + p.between.join()}><Button size="small" color="inherit" onClick={() => { setMessage(null); selection.show(p.between[0]) }}>{p.kind === 'start' ? words.problems.start(seatName(p.seat), p.open) : `${words.problems[p.kind]}: ${p.between.map((key) => find(key)?.id).join(', ')}`}</Button></Box>)}
            {outside.map(([key, id]) => <Box key={key}><Button size="small" color="inherit" onClick={() => { setMessage(null); selection.show(key) }}>{words.problems.outside(id)}</Button></Box>)}
          </Alert>
        )}
        {!shaping && !balance.running && uneven.length > 0 && (
          <Alert severity="info" sx={{ mt: 2 }}>
            <Typography sx={{ fontWeight: 600 }}>{words.seats.uneven.title}</Typography>
            {uneven.map((l) => <Typography key={l.kind} variant="body2">{words.seats.uneven[l.kind](seatName(l.low), l.least, seatName(l.high), l.most)}</Typography>)}
            <Typography variant="body2">{editing && locked.length ? `${words.seats.uneven.help} ${words.seats.uneven.locked}` : words.seats.uneven.help}</Typography>
          </Alert>
        )}
        {shaping ? <Box sx={{ mt: 3 }}><BoardTable spaces={spaces} seats={seats} /></Box> : <Accordion expanded={seatsOpen} onChange={(_, open) => setSeatsOpen(open)} slotProps={{ heading: { component: 'h2' } }} sx={{ mt: 2 }}>
          <AccordionSummary expandIcon={copy.symbols.expand}><Typography component="span" sx={{ fontWeight: 600 }}>{`${words.seats.title}. ${words.seats.gap(gapOf(reports.map((r) => r.value)))}`}</Typography></AccordionSummary>
          <AccordionDetails><SeatsTable reports={reports} weights={weights} chosen={seat} seats={seats} onChoose={(s) => setSeat(s === seat ? null : s)} onEdit={editing ? () => setDialog('scoring') : null} /></AccordionDetails>
        </Accordion>}
      </Box>
      {dialog === 'leave' && game && <Confirm {...words.game.unsaved} danger onClose={() => setDialog(null)} onConfirm={() => void navigate(game.back)} />}
      {dialog === 'picker' && selected && (
        <TilePicker expansions={expansions} used={Object.values(map.tiles)} onPick={(id) => { editor.place(selected, id); setDialog(null) }} onClose={() => setDialog(null)} />
      )}
      {dialog === 'name' && <NameDialog initial="" required onSave={(name) => saveNamed(name, now.id)} onClose={() => setDialog(null)} />}
      {dialog === 'copy' && <NameDialog initial={mine.name ?? tidyName(game?.title ?? '') ?? ''} required onSave={(name) => saveNamed(name, crypto.randomUUID())} onClose={() => setDialog(null)} />}
      {dialog === 'signIn' && (
        <Dialog open onClose={() => setDialog(null)} aria-labelledby="sign-in-to-save">
          <DialogTitle id="sign-in-to-save">{words.signIn.title}</DialogTitle>
          <DialogContent>
            <Typography sx={{ mb: 2 }}>{words.signIn.body}</Typography>
            <SignInButtons toMap onLeave={editing ? undefined : keep} />
          </DialogContent>
          <DialogActions><Button onClick={() => setDialog(null)}>{words.signIn.cancel}</Button></DialogActions>
        </Dialog>
      )}
      {dialog === 'options' && <MapOptions now={now} fixed={!!game} onChange={editor.change} onClose={() => setDialog(null)} />}
      {dialog === 'scoring' && <SeatScoring now={now} onChange={editor.change} onClose={() => setDialog(null)} />}
      {dialog === 'strings' && (
        <MapStrings
          shared={now}
          onClose={() => setDialog(null)}
          onOpen={editing ? openImported : null}
        />
      )}
    </Layout>
  )
}
