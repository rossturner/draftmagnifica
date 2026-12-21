import { Alert, Box, Button, Card, Container, Stack, Typography } from '@mui/material'
import { type ReactNode, useEffect, useState } from 'react'
import { Link as RouterLink, useSearchParams } from 'react-router'
import { Layout } from '../components/Layout.tsx'
import { SignInButtons } from '../components/SignInButtons.tsx'
import { copy } from '../copy.ts'
import { BuildingMap, FinishedMap, Layouts, OfferedFactions, RankedFactions, Screens, Slices, SystemHand } from '../home/pictures.tsx'
import { useMe } from '../queries.ts'
import { gold, homeBand } from '../theme.ts'

const h = copy.home

const Text = ({ children }: { children: string }) => <Typography color="textSecondary" sx={{ fontSize: '1.06rem' }}>{children}</Typography>
const Title = ({ children }: { children: string }) => <Typography variant="h4" component="h2" sx={{ fontSize: { xs: '1.65rem', md: '2.4rem' }, lineHeight: 1.15, letterSpacing: '0.02em' }}>{children}</Typography>

function Band({ shaded = false, children }: { shaded?: boolean; children: ReactNode }) {
  return (
    <Box component="section" sx={{ bgcolor: shaded ? homeBand : undefined, py: { xs: 6, md: 11 } }}>
      <Container maxWidth="lg">
        <Stack spacing={{ xs: 3, md: 5 }}>{children}</Stack>
      </Container>
    </Box>
  )
}

function Method({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <Card sx={{ p: { xs: 2.25, md: 3.5 }, display: 'flex', flexDirection: 'column', gap: 2.25 }}>
      <Typography variant="h5" component="h3" sx={{ color: gold }}>{title}</Typography>
      <Text>{text}</Text>
      {children}
    </Card>
  )
}

function CreateGame() {
  const { data: me, isPending } = useMe()
  return (
    <Stack spacing={2}>
      <Title>{h.create.title}</Title>
      {me?.organiser ? (
        <>
          <Text>{h.create.links}</Text>
          <Box><Button variant="contained" size="large" component={RouterLink} to="/games/new">{copy.games.newGame}</Button></Box>
        </>
      ) : (
        <>
          <Text>{`${h.create.signIn} ${h.create.links}`}</Text>
          <Text>{h.create.free}</Text>
          <Box sx={{ minHeight: 46, display: { sm: 'flex' } }}>{!isPending && <SignInButtons />}</Box>
        </>
      )}
    </Stack>
  )
}

export function Home() {
  const [params, setParams] = useSearchParams()
  const [failed] = useState(params.get('sign-in') === 'failed')
  useEffect(() => {
    if (params.get('sign-in') !== 'failed') return
    const next = new URLSearchParams(params)
    next.delete('sign-in')
    setParams(next, { replace: true })
  }, [params, setParams])
  return (
    <Layout width={false}>
      <Box component="section" sx={{ overflow: 'hidden' }}>
        <Container maxWidth="lg" sx={{ position: 'relative', display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, gap: 2.5, py: { xs: 4.5, md: 5 } }}>
          <Stack spacing={3} sx={{ width: { md: '46%' }, flexShrink: 0 }}>
            {failed && <Alert severity="error">{h.signInFailed}</Alert>}
            <Typography variant="h4" component="h1" sx={{ fontSize: { xs: '2.1rem', md: '3.5rem' }, lineHeight: 1.08, letterSpacing: '0.01em' }}>{h.headline}</Typography>
            <Typography sx={{ fontSize: { xs: '1.06rem', md: '1.2rem' }, color: '#D5D9E4' }}>{h.purpose}</Typography>
          </Stack>
          <Box sx={{ width: { xs: '100%', md: '58%' }, flexShrink: 0 }}><FinishedMap /></Box>
        </Container>
      </Box>
      <Band shaded>
        <Stack spacing={2}>
          <Title>{h.factions.title}</Title>
          <Text>{h.factions.text}</Text>
        </Stack>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' }, gap: 3 }}>
          <Method title={copy.form.cards.factions.ban_rank.title} text={h.factions.banRank}><RankedFactions /></Method>
          <Method title={copy.form.cards.factions.dealt_sets.title} text={h.factions.offered}><OfferedFactions /></Method>
        </Box>
      </Band>
      <Band>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.35fr) minmax(0, 1fr)' }, gap: { xs: 3.5, md: 6 }, alignItems: 'center' }}>
          <Stack spacing={2.5} sx={{ order: { md: 1 } }}>
            <Title>{h.map.title}</Title>
            <Text>{h.map.text}</Text>
            <SystemHand />
            <Text>{h.map.table}</Text>
          </Stack>
          <BuildingMap />
        </Box>
      </Band>
      <Band shaded>
        <Stack spacing={2}>
          <Title>{h.milty.title}</Title>
          <Text>{h.milty.text}</Text>
        </Stack>
        <Slices />
      </Band>
      <Band>
        <Stack spacing={2}>
          <Title>{h.day.title}</Title>
          <Text>{h.day.text}</Text>
        </Stack>
        <Screens />
      </Band>
      <Band shaded>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={{ xs: 2.5, md: 6 }} sx={{ alignItems: { xs: 'flex-start', md: 'flex-end' } }}>
          <Stack spacing={2} sx={{ flexGrow: 1 }}>
            <Title>{h.builder.title}</Title>
            <Text>{h.builder.text}</Text>
          </Stack>
          <Button variant="outlined" size="large" component={RouterLink} to="/boards" sx={{ flexShrink: 0 }}>{copy.site.map}</Button>
        </Stack>
        <Layouts />
      </Band>
      <Band><CreateGame /></Band>
    </Layout>
  )
}
