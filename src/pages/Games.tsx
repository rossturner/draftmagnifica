import { Box, Button, Card, CardActionArea, CardContent, Chip, Stack, Typography } from '@mui/material'
import { Navigate, Link as RouterLink } from 'react-router'
import { Layout } from '../components/Layout.tsx'
import { Failed, LoadingCards } from '../components/Loading.tsx'
import { copy } from '../copy.ts'
import { formatDate } from '../dates.ts'
import { assigning, listedInStep, listedSettingUp, listedStep } from '../game/model.ts'
import { type ListedGame, useGames, useMe } from '../queries.ts'

const waitingStages: ListedGame['stage'][] = ['banning', 'ranking', 'leftover', 'picking']

const isWaiting = (game: ListedGame) => !game.playRound && (game.building || waitingStages.includes(game.stage) || listedSettingUp(game))

function GameCard({ game, waiting }: { game: ListedGame; waiting: boolean }) {
  const inStep = !game.building && listedInStep(game, waitingStages)
  const assigned = assigning(game)
  return (
    <Card sx={{ borderColor: waiting ? 'primary.main' : 'divider' }}>
      <CardActionArea component={RouterLink} to={`/game/${game.id}`} data-waiting={waiting}>
        <CardContent sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <Box sx={{ flexGrow: 1, minWidth: 200 }}>
            <Typography variant="h6" component="h2">
              {game.title}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              {formatDate(game.plannedDate) ?? copy.games.noDate}
            </Typography>
          </Box>
          <Box sx={{ textAlign: { xs: 'left', sm: 'right' } }}>
            <Chip
              size="small"
              label={game.winnerName ? copy.games.won(game.winnerName) : game.playRound ? copy.games.inPlay(game.playRound) : game.building ? copy.games.building : assigned ? copy.games.assigning : listedStep(game)}
              color={waiting ? 'primary' : 'default'}
              variant={waiting ? 'filled' : 'outlined'}
            />
            <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 0.5 }}>
              {inStep ? (assigned ? copy.games.progressAssigned : copy.games.progress)(game.doneCount, game.playerCount) : copy.games.players(game.playerCount)}
            </Typography>
          </Box>
        </CardContent>
      </CardActionArea>
    </Card>
  )
}

export function Games() {
  const me = useMe()
  const signedIn = !!me.data?.organiser
  const games = useGames(signedIn)
  if (me.data && !signedIn) return <Navigate to="/" replace />
  const waitingId = games.data?.games.find(isWaiting)?.id
  return (
    <Layout width="md">
      <Stack direction="row" sx={{ alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" component="h1" sx={{ flexGrow: 1 }}>
          {copy.games.title}
        </Typography>
        <Button variant="contained" component={RouterLink} to="/games/new">
          {copy.games.newGame}
        </Button>
      </Stack>
      {me.error ? (
        <Failed error={me.error} retry={() => me.refetch()} />
      ) : games.error ? (
        <Failed error={games.error} retry={() => games.refetch()} />
      ) : !games.data ? (
        <LoadingCards />
      ) : games.data.games.length === 0 ? (
        <>
          <Typography sx={{ mb: 1 }}>{copy.games.none}</Typography>
          <Typography color="textSecondary">{copy.games.otherSignIn}</Typography>
        </>
      ) : (
        <Stack spacing={1.5}>
          {games.data.games.map((game) => (
            <GameCard key={game.id} game={game} waiting={game.id === waitingId} />
          ))}
        </Stack>
      )}
    </Layout>
  )
}
