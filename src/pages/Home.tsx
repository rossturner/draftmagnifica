import { Alert, Box, Button, Card, CardContent, Paper, Stack, Typography } from '@mui/material'
import { useEffect, useState } from 'react'
import { Link as RouterLink, useSearchParams } from 'react-router'
import type { GameView } from '../../worker/draft/view.ts'
import { Layout } from '../components/Layout.tsx'
import { copy } from '../copy.ts'
import { FactionIcon } from '../factions/FactionIcon.tsx'
import { shortName, useFactionName } from '../factions/names.ts'
import { SeatingRing } from '../game/SeatingRing.tsx'
import { useMe } from '../queries.ts'
import { cinzel } from '../theme.ts'
import { DiscordMark, GoogleMark } from './brands.tsx'

const h = copy.home
const ranked = ['emirates-of-hacan', 'federation-of-sol', 'naalu-collective', 'nekro-virus']
const hand = ['emirates-of-hacan', 'argent-flight', 'winnu']
const seats: [name: string, factionId: string, colourId: string][] = [
  ['Hannah', 'federation-of-sol', 'blue'],
  ['Marcus', 'naalu-collective', 'green'],
  ['Priya', 'xxcha-kingdom', 'orange'],
  ['Rachel', 'emirates-of-hacan', 'yellow'],
  ['Thomas', 'titans-of-ul', 'pink'],
  ['Georgia', 'nomad', 'purple'],
]

const example: GameView = {
  id: 'example',
  title: '',
  plannedDate: null,
  note: '',
  expansionIds: ['pok'],
  method: 'ban_rank',
  setSize: null,
  setsVisible: null,
  seatMode: 'random',
  colourMode: 'faction',
  speakerMode: 'draft',
  speakerPlayerId: 'example-3',
  stage: 'ready',
  minimumRanking: 4,
  factionIds: [],
  colourIds: [],
  turnPlayerId: null,
  removedPlayersBans: [],
  isOrganiser: false,
  me: null,
  players: seats.map(([name, factionId, colourId], index) => ({
    id: `example-${index + 1}`,
    name,
    seat: index + 1,
    submitted: false,
    submittedByOrganiser: false,
    joinedAfterBans: false,
    ban: null,
    ranking: null,
    set: null,
    colourRanking: null,
    result: { factionId, colourId, rankReceived: index === 2 ? 3 : 1, drawPosition: index + 1, priorityPosition: index + 1, byOrganiser: false },
  })),
}

const columns = (count: number) => ({ display: 'grid', gridTemplateColumns: { xs: '1fr', md: `repeat(${count}, 1fr)` }, gap: 2 })

function FactionName({ factionId }: { factionId: string }) {
  const factionName = useFactionName()
  return <>{shortName(factionName(factionId))}</>
}

function SignIn() {
  const { data: me, isPending } = useMe()
  if (isPending) return <Box sx={{ height: 46 }} />
  if (me?.organiser) {
    return (
      <Button variant="contained" size="large" component={RouterLink} to="/games">
        {copy.site.myGames}
      </Button>
    )
  }
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ justifyContent: 'center' }}>
      <Button
        size="large"
        href="/api/auth/google/start"
        startIcon={<GoogleMark />}
        sx={{
          bgcolor: '#131314',
          color: '#E3E3E3',
          border: '1px solid #8E918F',
          fontFamily: '"Roboto", sans-serif',
          fontWeight: 500,
          px: 2.5,
          '&:hover': { bgcolor: '#1F1F20' },
        }}
      >
        {h.google}
      </Button>
      <Button
        size="large"
        href="/api/auth/discord/start"
        startIcon={<DiscordMark />}
        sx={{ bgcolor: '#5865F2', color: '#FFFFFF', px: 2.5, '&:hover': { bgcolor: '#4752C4' } }}
      >
        {h.discord}
      </Button>
    </Stack>
  )
}

export function Home() {
  const [params, setParams] = useSearchParams()
  const [failed] = useState(params.get('sign-in') === 'failed')
  const { data: me, isPending } = useMe()
  useEffect(() => {
    if (params.get('sign-in') !== 'failed') return
    const next = new URLSearchParams(params)
    next.delete('sign-in')
    setParams(next, { replace: true })
  }, [params, setParams])
  return (
    <Layout>
      <Box sx={{ py: { xs: 5, md: 8 }, textAlign: 'center', maxWidth: 760, mx: 'auto' }}>
        <Typography variant="h4" component="h1" sx={{ fontSize: { xs: '1.6rem', md: '2.4rem' }, lineHeight: 1.25 }}>
          {h.headline}
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 2, mb: 3, fontSize: '1.1rem' }}>
          {h.purpose}
        </Typography>
        {failed && (
          <Alert severity="error" sx={{ mb: 2, textAlign: 'left' }}>
            {h.signInFailed}
          </Alert>
        )}
        <SignIn />
        {!isPending && !me?.organiser && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
            {h.signInNote}
          </Typography>
        )}
      </Box>
      <Typography variant="overline" color="primary" component="h2">
        {h.before}
      </Typography>
      <Box sx={{ ...columns(3), mt: 1, mb: 5 }}>
        {h.reasons.map(([title, text]) => (
          <Card key={title}>
            <CardContent>
              <Typography variant="h6" component="h3" gutterBottom>
                {title}
              </Typography>
              <Typography color="text.secondary">{text}</Typography>
            </CardContent>
          </Card>
        ))}
      </Box>
      <Typography variant="overline" color="primary" component="h2">
        {h.factions}
      </Typography>
      <Box sx={{ ...columns(2), mt: 1, mb: 5 }}>
        <Card>
          <CardContent>
            <Typography variant="h6" component="h3" gutterBottom>
              {copy.form.banRank}
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              {copy.form.banRankHelp}
            </Typography>
            {ranked.map((factionId, index) => (
              <Box key={factionId} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 0.75, borderTop: 1, borderColor: 'divider' }}>
                <Typography sx={{ width: 20, fontFamily: cinzel, fontWeight: 700, color: 'primary.main' }}>{index + 1}</Typography>
                <FactionIcon factionId={factionId} />
                <Typography>
                  <FactionName factionId={factionId} />
                </Typography>
              </Box>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <Typography variant="h6" component="h3" gutterBottom>
              {copy.form.hand}
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              {copy.form.handHelp}
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
              {hand.map((factionId) => (
                <Box key={factionId} sx={{ p: 1.5, textAlign: 'center', border: 1, borderColor: 'divider', borderRadius: 1 }}>
                  <FactionIcon factionId={factionId} size={56} />
                  <Typography variant="h6" component="p" sx={{ fontSize: '0.85rem', lineHeight: 1.2 }}>
                    <FactionName factionId={factionId} />
                  </Typography>
                </Box>
              ))}
            </Box>
          </CardContent>
        </Card>
      </Box>
      <Box sx={{ ...columns(2), alignItems: 'center', mb: 5 }}>
        <Box>
          <Typography variant="overline" color="primary">
            {h.tableOverline}
          </Typography>
          <Typography variant="h5" component="h2" gutterBottom>
            {h.tableTitle}
          </Typography>
          {h.table.map((text) => (
            <Typography key={text} color="text.secondary" sx={{ mb: 1.5 }}>
              {text}
            </Typography>
          ))}
        </Box>
        <Card>
          <CardContent>
            <SeatingRing game={example} />
          </CardContent>
        </Card>
      </Box>
      <Typography variant="overline" color="primary" component="h2">
        {h.also}
      </Typography>
      <Box sx={{ ...columns(4), mt: 1 }}>
        {h.alsoItems.map((text) => (
          <Paper key={text} variant="outlined" sx={{ p: 2 }}>
            <Typography variant="body2">{text}</Typography>
          </Paper>
        ))}
      </Box>
    </Layout>
  )
}
