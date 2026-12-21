import { Button, Typography } from '@mui/material'
import { useState } from 'react'
import { Link as RouterLink, useParams } from 'react-router'
import type { GameView } from '../../worker/draft/view.ts'
import { ApiError, answer, api } from '../api.ts'
import { Layout } from '../components/Layout.tsx'
import { Failed, LoadingCards } from '../components/Loading.tsx'
import { copy } from '../copy.ts'
import { gameMap, mapEditing, seatsOn, withPlayersHomes } from '../game/gameMap.ts'
import type { Game } from '../game/model.ts'
import { useChange } from '../game/useChange.ts'
import { LiveStatus } from '../live/LiveStatus.tsx'
import { useLive } from '../live/useLive.ts'
import { type Session, working } from '../map/useMapEditor.ts'
import { useGame } from '../queries.ts'
import { Builder, type BuilderGame } from './MapPage.tsx'

type Opened = { session: Session; openedFrom: string; game: Pick<BuilderGame, 'title' | 'mode' | 'withHomes' | 'seatsOn'> }

function open(game: Game): Opened | { refused: string } {
  if (!game.isOrganiser) return { refused: copy.form.onlyOrganiser }
  const mode = mapEditing(game)
  if (mode === 'closed') return { refused: game.setup === 'milty' ? copy.map.game.milty : copy.map.game.started }
  const drawn = gameMap(game)
  if (!drawn) return { refused: copy.game.map.unreadable }
  const { saved, map } = drawn
  const now = working(mode === 'layout' ? { ...saved, locked: [], map: { ...map, tiles: {} } } : { ...saved, map })
  return { session: { now, past: [] }, openedFrom: game.map.link, game: { title: game.title, mode, withHomes: (next) => withPlayersHomes(game, next), seatsOn: (map) => seatsOn(game, map) } }
}

function HeldMap({ gameId, held, link }: { gameId: string; held: Opened; link: string | undefined }) {
  const change = useChange(gameId)
  const live = useLive(gameId)
  const { session, openedFrom, game } = held
  const save = (link: string) =>
    change.mutateAsync(() => answer<GameView>(api.games[':gameId'].map.$put({ param: { gameId }, json: { slug: null, link, openedFrom } })))
  return <Builder session={session} game={{ ...game, back: `/game/${gameId}`, save, changed: link !== undefined && link !== openedFrom, status: <LiveStatus status={live} /> }} />
}

function EditMap({ gameId }: { gameId: string }) {
  const { data, error, isFetchedAfterMount, refetch } = useGame(gameId)
  const [held, setHeld] = useState<Opened | null>(null)
  const back = `/game/${gameId}`
  const found = !held && data && !error && isFetchedAfterMount ? open(data) : null
  if (found && 'session' in found) setHeld(found)
  if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
    return (
      <Layout>
        <Typography variant="h5" component="h1" gutterBottom>
          {error.message}
        </Typography>
      </Layout>
    )
  }
  if (held) return <HeldMap gameId={gameId} held={held} link={data?.map.link} />
  return (
    <Layout>
      {found && 'refused' in found ? (
        <>
          <Typography sx={{ mb: 2 }}>{found.refused}</Typography>
          <Button variant="outlined" component={RouterLink} to={back}>{copy.form.back}</Button>
        </>
      ) : error ? <Failed error={error} retry={() => void refetch()} /> : <LoadingCards />}
    </Layout>
  )
}

export function GameMapPage() {
  const gameId = useParams().gameId!
  return <EditMap key={gameId} gameId={gameId} />
}
