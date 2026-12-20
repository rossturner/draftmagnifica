import { Alert, Box, Button, Card, CardActionArea, CardActions, CardContent, Stack, Typography } from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link as RouterLink, Navigate } from 'react-router'
import { boardOf } from '../../worker/map/boards.ts'
import { readLink } from '../../worker/map/link.ts'
import { answer, api } from '../api.ts'
import { Layout } from '../components/Layout.tsx'
import { Failed, LoadingCards } from '../components/Loading.tsx'
import { copy } from '../copy.ts'
import { formatDay } from '../dates.ts'
import { Confirm } from '../game/dialogs.tsx'
import { BoardThumb } from '../map/BoardThumb.tsx'
import { keys, type SavedMap, useMaps, useMe } from '../queries.ts'

const words = copy.maps

export function Maps() {
  const me = useMe()
  const signedIn = !!me.data?.organiser
  const maps = useMaps(signedIn)
  const client = useQueryClient()
  const remove = useMutation({
    mutationFn: (mapId: string) => answer(api.maps[':mapId'].$delete({ param: { mapId } })),
    onSettled: () => client.invalidateQueries({ queryKey: keys.maps }),
  })
  if (me.data && !signedIn) return <Navigate to="/" replace />
  return (
    <Layout>
      <Stack direction="row" sx={{ alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" component="h1" sx={{ flexGrow: 1 }}>{words.title}</Typography>
        <Button variant="contained" component={RouterLink} to="/boards">{words.newMap}</Button>
      </Stack>
      {remove.error && <Alert severity="error" sx={{ mb: 2 }}>{remove.error.message}</Alert>}
      {me.error ? (
        <Failed error={me.error} retry={() => me.refetch()} />
      ) : maps.error ? (
        <Failed error={maps.error} retry={() => maps.refetch()} />
      ) : !maps.data ? (
        <LoadingCards />
      ) : maps.data.maps.length === 0 ? (
        <>
          <Typography sx={{ mb: 1 }}>{words.none}</Typography>
          <Typography color="text.secondary">{words.otherSignIn}</Typography>
        </>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 2 }}>
          {maps.data.maps.map((saved) => <MapCard key={saved.id} saved={saved} onDelete={() => remove.mutate(saved.id)} />)}
        </Box>
      )}
    </Layout>
  )
}

function MapCard({ saved, onDelete }: { saved: SavedMap; onDelete: () => void }) {
  const [deleting, setDeleting] = useState(false)
  const shared = readLink(saved.link)
  if (!shared) return null
  const { map, name = '' } = shared
  const board = boardOf(map.spaces)
  return (
    <Card sx={{ display: 'flex', flexDirection: 'column' }}>
      <CardActionArea component={RouterLink} to={`/map${saved.link}&saved=${saved.id}`} sx={{ flexGrow: 1 }}>
        <BoardThumb spaces={map.spaces} tiles={map.tiles} />
        <CardContent>
          <Typography component="h2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{name}</Typography>
          <Typography variant="body2" color="text.secondary">{board ? copy.boards.name(board) : copy.boards.custom(map.spaces.filter((s) => s.kind === 'home').length)}</Typography>
          <Typography variant="body2" color="text.secondary">{words.saved(formatDay(saved.savedAt))}</Typography>
        </CardContent>
      </CardActionArea>
      <CardActions>
        <Button size="small" color="error" aria-label={words.deleteNamed(name)} onClick={() => setDeleting(true)}>{words.delete}</Button>
      </CardActions>
      {deleting && <Confirm danger title={words.deleteTitle(name)} body={words.deleteBody} confirm={words.deleteConfirm} onClose={() => setDeleting(false)} onConfirm={onDelete} />}
    </Card>
  )
}
