import { Box, Button, Card, CardActionArea, CardContent, Stack, Typography } from '@mui/material'
import { useMemo, useState } from 'react'
import { Link as RouterLink, useParams } from 'react-router'
import { type Board, boardBySlug, boardOf, boards } from '../../worker/map/boards.ts'
import { expansionsOf } from '../../worker/map/strings.ts'
import { tileById } from '../../worker/map/tiles.ts'
import { Layout } from '../components/Layout.tsx'
import { copy } from '../copy.ts'
import { BoardTable } from '../map/BoardTable.tsx'
import { BoardThumb } from '../map/BoardThumb.tsx'
import { BoardView } from '../map/BoardView.tsx'
import { ColouringSelect } from '../map/ColouringSelect.tsx'
import type { Colouring } from '../map/scene.ts'
import { unfinished } from '../map/useMapEditor.ts'
import { NotFound } from './Static.tsx'

const words = copy.boards
const systems = (board: Board) => board.spaces.filter((s) => s.kind === 'system').length

const needed = (board: Board) => {
  const ids = new Set<string>(board.spaces.flatMap((s) => (s.kind === 'lane' ? [tileById.get(s.tile)!.expansion] : [])))
  const names = Object.entries(copy.expansions).filter(([id]) => id !== 'base' && ids.has(id)).map(([, name]) => name)
  return names.length ? words.needs(names) : null
}

export function Boards() {
  const counts = [...new Set(boards.map((b) => b.seats))]
  const [kept] = useState(() => unfinished()?.now.map.spaces ?? null)
  return (
    <Layout>
      <Typography variant="h4" component="h1" gutterBottom>{words.title}</Typography>
      <Typography sx={{ mb: 3 }}>{words.intro}</Typography>
      {kept && <Button variant="contained" component={RouterLink} to="/map" sx={{ mb: 3 }}>{words.carryOnWith(kept.filter((s) => s.kind === 'home').length, boardOf(kept))}</Button>}
      {counts.map((count) => (
        <Box component="section" key={count} aria-labelledby={`players-${count}`} sx={{ mb: 3 }}>
          <Typography variant="h5" component="h2" id={`players-${count}`} gutterBottom>{words.players(count)}</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 2 }}>
            {boards.filter((b) => b.seats === count).map((board) => <BoardCard key={board.slug} board={board} />)}
          </Box>
        </Box>
      ))}
    </Layout>
  )
}

function BoardCard({ board }: { board: Board }) {
  const needs = needed(board)
  return (
    <Card>
      <CardActionArea component={RouterLink} to={`/map?board=${board.slug}`} sx={{ height: '100%' }}>
        <BoardThumb spaces={board.spaces} />
        <CardContent>
          <Typography sx={{ fontWeight: 600 }}>{words.names[board.slug]}</Typography>
          <Typography variant="body2" color="text.secondary">{words.systems(systems(board), board.seats)}</Typography>
          {needs && <Typography variant="body2" color="text.secondary">{needs}</Typography>}
        </CardContent>
      </CardActionArea>
    </Card>
  )
}

export function BoardPage() {
  const board = boardBySlug.get(useParams().slug ?? '')
  return board ? <OneBoard key={board.slug} board={board} /> : <NotFound />
}

function OneBoard({ board }: { board: Board }) {
  const [colouring, setColouring] = useState<Colouring>('home')
  const [selected, setSelected] = useState<string | null>(null)
  const [started] = useState(() => boardOf(unfinished()?.now.map.spaces ?? []) === board)
  const needs = needed(board)
  const map = useMemo(() => ({ spaces: board.spaces, tiles: {}, homes: {} }), [board])
  const expansions = useMemo(() => expansionsOf(map), [map])
  return (
    <Layout>
      <Button component={RouterLink} to="/boards" size="small">{words.all}</Button>
      <Typography variant="h4" component="h1">{words.about(board)}</Typography>
      <Typography color="text.secondary">{[words.systems(systems(board), board.seats), needs].filter(Boolean).join('. ')}</Typography>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2, my: 2, alignItems: 'center' }}>
        {started && <Button variant="contained" component={RouterLink} to="/map">{words.carryOn}</Button>}
        <Button variant={started ? 'outlined' : 'contained'} component={RouterLink} to={`/map?board=${board.slug}`}>{words.makeMap}</Button>
        <ColouringSelect value={colouring} onChange={setColouring} />
      </Stack>
      <BoardView bare map={map} expansions={expansions} colouring={colouring} selected={selected} onSelect={setSelected} height={{ xs: '60vh', md: '70vh' }} />
      <Box sx={{ mt: 3 }}><BoardTable spaces={board.spaces} /></Box>
    </Layout>
  )
}
