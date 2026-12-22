import { Alert, Button, Card, CardContent, Stack, Typography } from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router'
import { answer, api } from '../api.ts'
import { copy } from '../copy.ts'
import { useBusy } from '../live/busy.ts'
import { keys } from '../queries.ts'
import { Confirm } from './dialogs.tsx'
import { type Game, inTwilight, spliceBegun } from './model.ts'
import type { Change } from './useChange.ts'

const s = copy.game.setup

export function StartDraft({ game, change }: { game: Game; change: Change }) {
  const [asking, setAsking] = useState(false)
  useBusy(asking)
  return (
    <>
      <Button variant="contained" onClick={() => setAsking(true)} disabled={change.isPending}>
        {s.start}
      </Button>
      {asking && (
        <Confirm
          title={s.startTitle}
          body={game.setup === 'milty' ? [s.startMilty] : inTwilight(game) ? [s.startTwilight] : [...(game.seatMode === 'random' ? [s.startSeats] : []), s.startBody]}
          confirm={s.start}
          onClose={() => setAsking(false)}
          onConfirm={() => change.mutate(() => answer(api.games[':gameId'].start.$post({ param: { gameId: game.id } })))}
        />
      )}
    </>
  )
}

export function Manage({ game, change }: { game: Game; change: Change }) {
  const [asking, setAsking] = useState<'restart' | 'restartSplice' | 'delete' | null>(null)
  useBusy(asking !== null)
  const client = useQueryClient()
  const navigate = useNavigate()
  const param = { gameId: game.id }
  const remove = useMutation({
    mutationFn: () => answer(api.games[':gameId'].$delete({ param })),
    onSuccess: async () => {
      client.removeQueries({ queryKey: keys.game(game.id) })
      await client.invalidateQueries({ queryKey: keys.games })
      navigate('/games')
    },
  })
  const error = change.error ?? remove.error
  const before = game.stage === 'setting_up'
  return (
    <Card>
      <CardContent>
        <Typography variant="h5" component="h2" gutterBottom>
          {s.manage}
        </Typography>
        {before && <Typography sx={{ mb: 2 }}>{game.setup === 'milty' ? s.organiserMilty : s.organiser}</Typography>}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error.message}
          </Alert>
        )}
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
          {before ? (
            <>
              {game.setup === 'standard' && <StartDraft game={game} change={change} />}
              <Button variant="outlined" component={RouterLink} to={`/game/${game.id}/edit`}>
                {s.change}
              </Button>
            </>
          ) : (
            <Button variant="outlined" onClick={() => setAsking('restart')} disabled={change.isPending}>
              {s.restart}
            </Button>
          )}
          {spliceBegun(game) && !game.play && (
            <Button variant="outlined" onClick={() => setAsking('restartSplice')} disabled={change.isPending}>
              {s.restartSplice}
            </Button>
          )}
          <Button color="error" onClick={() => setAsking('delete')}>
            {s.delete}
          </Button>
        </Stack>
      </CardContent>
      {asking === 'restart' && (
        <Confirm
          title={s.restartTitle}
          body={[game.setup === 'milty' ? (inTwilight(game) ? s.restartTwilightMilty : s.restartMilty) : inTwilight(game) ? s.restartTwilight : s.restartBody, ...(game.build ? [s.restartMap] : []), ...(game.play ? [s.restartPlay] : [])]}
          confirm={s.restart}
          phrase={s.restartPhrase}
          danger
          onClose={() => setAsking(null)}
          onConfirm={() => change.mutate(() => answer(api.games[':gameId'].restart.$post({ param })))}
        />
      )}
      {asking === 'restartSplice' && (
        <Confirm
          title={s.restartSpliceTitle}
          body={[s.restartSpliceBody]}
          confirm={s.restartSplice}
          onClose={() => setAsking(null)}
          onConfirm={() => change.mutate(() => answer(api.games[':gameId'].twilight.splice.restart.$post({ param })))}
        />
      )}
      {asking === 'delete' && (
        <Confirm
          title={s.deleteTitle}
          body={[s.deleteBody]}
          confirm={s.delete}
          phrase={s.deletePhrase}
          danger
          onClose={() => setAsking(null)}
          onConfirm={() => remove.mutate()}
        />
      )}
    </Card>
  )
}
