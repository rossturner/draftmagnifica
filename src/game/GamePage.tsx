import { Alert, Box, Stack, Typography, useMediaQuery, useTheme } from '@mui/material'
import { useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { ApiError, answer, api } from '../api.ts'
import { Layout } from '../components/Layout.tsx'
import { Failed, LoadingCards } from '../components/Loading.tsx'
import { copy } from '../copy.ts'
import { LiveStatus } from '../live/LiveStatus.tsx'
import { useLive } from '../live/useLive.ts'
import { keys, useGame } from '../queries.ts'
import { About } from './About.tsx'
import { Assign } from './Assign.tsx'
import { BanEditor, Banning, BansList, Leftover, RankEditor, Ranking } from './BanRank.tsx'
import { GameDay } from './GameDay.tsx'
import { HandEditor, OtherHands, Picking } from './Hand.tsx'
import { MapCard } from './GameMap.tsx'
import { Header } from './Header.tsx'
import { Manage } from './Manage.tsx'
import { buildingMap, type Game, inTwilight, myPlayer, numberWord, spliceBegun, type StepKey } from './model.ts'
import { PlayPage } from '../play/PlayPage.tsx'
import { StartGame } from '../play/StartGame.tsx'
import { PlaceSystems } from './PlaceSystems.tsx'
import { MiltyDraft } from '../milty/MiltyDraft.tsx'
import { SliceCheck } from '../milty/SliceCheck.tsx'
import { AssignCards } from '../twilight/AssignCards.tsx'
import { ChooseCards, KeptCards } from '../twilight/ChooseCards.tsx'
import { Revealed } from '../twilight/Revealed.tsx'
import { Splice } from '../twilight/Splice.tsx'
import { PlayersCard } from './PlayersCard.tsx'
import { Progress } from './Progress.tsx'
import { AssignedList } from './Results.tsx'
import { Steps } from './Steps.tsx'
import { type Change, useChange } from './useChange.ts'
import { type Placing, usePlacing } from './usePlacing.ts'

const g = copy.game

interface Entry {
  status: 'entering' | 'done' | 'refused' | 'failed'
  notice?: string
  error?: Error
}

function useEntry(gameId: string): Entry & { retry: () => void } {
  const [params, setParams] = useSearchParams()
  const key = params.get('key')
  const [entry, setEntry] = useState<Entry>({ status: key ? 'entering' : 'done' })
  const [attempt, setAttempt] = useState(0)
  const started = useRef<string | null>(null)
  const client = useQueryClient()
  useEffect(() => {
    if (!key) return
    const id = `${gameId}:${key}:${attempt}`
    if (started.current === id) return
    started.current = id
    setEntry({ status: 'entering' })
    const finish = (next: Entry) => {
      if (next.status === 'done') void client.resetQueries({ queryKey: keys.game(gameId) })
      setEntry(next)
    }
    answer<{ playerName: string; switched: boolean }>(
      api.games[':gameId'].enter.$post({ param: { gameId }, json: { key } }),
    ).then(
      (entered) => finish({ status: 'done', notice: entered.switched ? g.switched(entered.playerName) : undefined }),
      (error: Error) =>
        finish({ status: error instanceof ApiError && error.status === 403 ? 'refused' : 'failed', error }),
    )
  }, [key, gameId, attempt, client])
  useEffect(() => {
    if (!key || entry.status === 'entering' || entry.status === 'failed') return
    const next = new URLSearchParams(params)
    next.delete('key')
    setParams(next, { replace: true })
  }, [key, entry.status, params, setParams])
  return { ...entry, retry: () => setAttempt((count) => count + 1) }
}

const miltyIntro = (game: Game) => (inTwilight(game) ? g.introTwilightMilty((game.milty?.style ?? 'milty') !== 'milty') : g.introMilty((game.milty?.style ?? 'milty') !== 'milty'))

function stepContent(game: Game, change: Change, placing: Placing, key: StepKey, state: 'now' | 'done'): ReactNode {
  const playing = !!game.me
  if (key === 'bans') {
    if (state === 'done') return <BansList game={game} />
    return (
      <>
        {playing && <Banning game={game} change={change} />}
        {game.setup === 'milty' && <BansList game={game} />}
        {game.isOrganiser && (
          <Progress
            game={game}
            change={change}
            editor={(player, close) => <BanEditor game={game} playerId={player.id} change={change} onDone={close} />}
          />
        )}
      </>
    )
  }
  if (key === 'factions') {
    if (state === 'done') return <AssignedList game={game} />
    if (game.stage === 'leftover') return <Leftover game={game} change={change} />
    return (
      <>
        {playing && <Ranking game={game} change={change} />}
        {game.isOrganiser && (
          <Progress
            game={game}
            change={change}
            editor={(player, close) => <RankEditor game={game} playerId={player.id} change={change} onDone={close} />}
          />
        )}
      </>
    )
  }
  if (key === 'choose') {
    if (state === 'done') {
      return (
        <>
          <AssignedList game={game} />
          <OtherHands game={game} everyone />
        </>
      )
    }
    return (
      <>
        {playing && <Picking game={game} change={change} />}
        {game.isOrganiser && (
          <Progress
            game={game}
            change={change}
            blocked={game.setsVisible ? undefined : g.selection.hiddenFromOrganiser}
            editor={(player, close) => (
              <HandEditor game={game} playerId={player.id} hand={player.set ?? []} change={change} onDone={close} />
            )}
          />
        )}
      </>
    )
  }
  if (key === 'assign') {
    if (state === 'done') return <AssignedList game={game} />
    if (game.isOrganiser) return <Assign game={game} change={change} />
    return (
      <>
        <Typography sx={{ mb: 2 }}>{g.assign.player}</Typography>
        <AssignedList game={game} />
      </>
    )
  }
  if (key === 'referenceCards') {
    if (state === 'done') return game.twilight!.me ? <KeptCards cards={game.twilight!.me.kept.map((kept) => kept.card)} /> : null
    return <ChooseCards game={game} change={change} />
  }
  if (key === 'assignCards') return state === 'done' ? <Revealed game={game} /> : <AssignCards game={game} change={change} />
  if (key === 'milty') return <MiltyDraft game={game} intro={miltyIntro(game)} />
  if (key === 'map') {
    return (
      <Stack spacing={3}>
        <PlaceSystems game={game} placing={placing} />
        {game.isOrganiser && state === 'now' && !spliceBegun(game) && <StartGame game={game} />}
      </Stack>
    )
  }
  if (key === 'splice') return <Splice game={game} change={change} state={state} />
  if (key === 'gameDay') return <GameDay game={game} />
  return null
}

function Loaded({ game, notice, problem }: { game: Game; notice?: string; problem?: string }) {
  const live = useLive(game.id)
  return (
    <>
      <LiveStatus status={live} />
      {notice && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {notice}
        </Alert>
      )}
      {problem && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {problem}
        </Alert>
      )}
      {game.play ? <PlayPage game={game} /> : <Drafting game={game} />}
    </>
  )
}

function Drafting({ game }: { game: Game }) {
  const change = useChange(game.id)
  const playersChange = useChange(game.id)
  const manageChange = useChange(game.id)
  const placing = usePlacing(game)
  const intro =
    game.setup === 'milty' ? miltyIntro(game) : inTwilight(game) ? g.introTwilight : game.method === 'dealt_sets' ? g.introSelection(numberWord(game.setSize ?? 0)) : game.method === 'assigned' ? g.introAssigned(game.systemMode === 'players') : g.introBanRank
  const miltyPicking = game.setup === 'milty' && game.stage === 'picking' && !!game.milty?.turn
  const wide = useMediaQuery(useTheme().breakpoints.up('md'), { noSsr: true })
  if (miltyPicking && !wide) return <MiltyDraft game={game} intro={intro} />
  const side = (
    <Stack spacing={3}>
      {!miltyPicking && <MapCard game={game} />}
      {game.isOrganiser && <PlayersCard game={game} change={playersChange} />}
      <About game={game} />
    </Stack>
  )
  return (
    <>
      <Header game={game} />
      <Box component="section" aria-label={g.steps} sx={{ mt: 3 }}>
        <Typography sx={{ mb: 2.5 }}>{intro}</Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: buildingMap(game) || miltyPicking ? 'minmax(0, 1fr)' : { xs: '1fr', md: '7fr 5fr' }, gap: 3, alignItems: 'start' }}>
          <Stack spacing={3}>
            {game.stage === 'setting_up' && !game.isOrganiser && <Typography>{g.setup.player}</Typography>}
            {game.setup === 'milty' && game.stage === 'setting_up' && game.isOrganiser && <SliceCheck game={game} />}
            {game.isOrganiser && <Manage game={game} change={manageChange} />}
            {placing.refusal && !game.build?.turn && <Alert severity="error" onClose={() => placing.change.reset()}>{placing.refusal.message}</Alert>}
            <Steps game={game} render={(key, state) => stepContent(game, change, placing, key, state)} />
          </Stack>
          {side}
        </Box>
      </Box>
    </>
  )
}

export function GamePage() {
  const gameId = useParams().gameId!
  const entry = useEntry(gameId)
  const game = useGame(gameId, entry.status === 'done')
  const me = game.data ? myPlayer(game.data) : null
  const playingAs = game.data && !game.data.isOrganiser ? me?.name : undefined
  const refusal = (error: unknown) => error instanceof ApiError && (error.status === 403 || error.status === 404)
  const needsLink = game.error instanceof ApiError && game.error.status === 403
  const fatal = refusal(game.error)
  const problem = game.data && !fatal ? game.error?.message : undefined
  const message = (text: string) => (
    <>
      <Typography variant="h5" component="h1" gutterBottom>
        {text}
      </Typography>
      {needsLink && <Typography color="textSecondary">{g.needLink}</Typography>}
    </>
  )
  let content: ReactNode
  if (entry.status === 'refused') content = message(entry.error!.message)
  else if (entry.status === 'failed') content = <Failed error={entry.error!} retry={entry.retry} />
  else if (entry.status === 'entering') content = <LoadingCards />
  else if (game.data && !fatal)
    content = <Loaded game={game.data} notice={entry.notice} problem={problem} />
  else if (fatal) content = message(game.error!.message)
  else if (game.error) content = <Failed error={game.error} retry={() => void game.refetch()} />
  else content = <LoadingCards />
  return <Layout playingAs={playingAs}>{content}</Layout>
}
