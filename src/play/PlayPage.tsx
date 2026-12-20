import { Alert, BottomNavigation, BottomNavigationAction, Box, Button, Dialog, DialogActions, DialogTitle, Paper, Stack, Typography } from '@mui/material'
import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router'
import { copy } from '../copy.ts'
import type { Game } from '../game/model.ts'
import { useBusy } from '../live/busy.ts'
import { GameDetails } from './GameDetails.tsx'
import { HistoryTab } from './HistoryTab.tsx'
import { MapTab } from './MapTab.tsx'
import { type Open, OpenProvider } from './open.ts'
import { PlayDialog } from './PlayDialogs.tsx'
import { PointsTab } from './PointsTab.tsx'
import { RoundTab } from './RoundTab.tsx'
import { type Recorder, useRecord } from './useRecord.ts'

const p = copy.play
const tabs = ['round', 'points', 'map', 'history'] as const
type Tab = (typeof tabs)[number]
const icons: Record<Tab, string> = { round: 'M12 3a9 9 0 1 0 9 9M12 7v5l3 2', points: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6L12 16.7 6.6 19.6l1.1-6L3.2 9.4l6.1-.8z', map: 'M7 3h10l5 9-5 9H7l-5-9z', history: 'M4 6h16M4 12h16M4 18h10' }

const TabIcon = ({ tab }: { tab: Tab }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
    <path d={icons[tab]} />
  </svg>
)

function Repeat({ asking }: { asking: NonNullable<Recorder['asking']> }) {
  useBusy(true)
  return (
    <Dialog open onClose={asking.cancel} aria-labelledby="repeat-title">
      <DialogTitle id="repeat-title">{asking.message}</DialogTitle>
      <DialogActions>
        <Button onClick={asking.cancel}>{copy.game.cancel}</Button>
        <Button variant="contained" onClick={asking.again}>{p.points.again}</Button>
      </DialogActions>
    </Dialog>
  )
}

export function PlayPage({ game }: { game: Game }) {
  const [params, setParams] = useSearchParams()
  const asked = params.get('tab')
  const tab: Tab = tabs.includes(asked as Tab) ? (asked as Tab) : 'round'
  const recorder = useRecord(game)
  const [details, setDetails] = useState(false)
  const [open, setOpen] = useState<Open | null>(null)
  const [closed, setClosed] = useState<string | null>(null)
  useBusy(open !== null)
  const impossible = useCallback((message: string) => {
    setOpen(null)
    setClosed(message)
  }, [])
  const show = useCallback((next: Open) => {
    setClosed(null)
    setOpen(next)
  }, [])
  const body = {
    round: <RoundTab game={game} recorder={recorder} />,
    points: <PointsTab game={game} recorder={recorder} />,
    map: <MapTab game={game} />,
    history: <HistoryTab game={game} recorder={recorder} />,
  }[tab]
  return (
    <OpenProvider value={show}>
    <Box sx={{ pb: 10 }}>
      <Stack direction="row" sx={{ alignItems: 'center', mb: 2, gap: 1 }}>
        <Typography variant="h5" component="h1" sx={{ flexGrow: 1, minWidth: 0 }}>{game.title}</Typography>
        <Button variant="outlined" onClick={() => setDetails(true)}>{p.details}</Button>
      </Stack>
      {closed && <Alert severity="info" onClose={() => setClosed(null)} sx={{ mb: 2 }}>{closed}</Alert>}
      {recorder.error && <Alert severity="error" onClose={recorder.clearError} sx={{ mb: 2 }}>{recorder.error.message}</Alert>}
      {body}
      <Paper component="nav" aria-label={p.tabsLabel} elevation={3} sx={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: (theme) => theme.zIndex.appBar, borderTop: 1, borderColor: 'divider', pb: 'env(safe-area-inset-bottom)' }}>
        <BottomNavigation showLabels value={tab} onChange={(_, value: Tab) => setParams({ tab: value })} sx={{ maxWidth: 720, mx: 'auto', bgcolor: 'transparent' }}>
          {tabs.map((key) => <BottomNavigationAction key={key} value={key} label={p.tabs[key]} icon={<TabIcon tab={key} />} />)}
        </BottomNavigation>
      </Paper>
      {recorder.asking && <Repeat asking={recorder.asking} />}
      {details && <GameDetails game={game} onClose={() => setDetails(false)} />}
      {open && <PlayDialog game={game} recorder={recorder} open={open} onOpen={show} onClose={() => setOpen(null)} onImpossible={impossible} />}
    </Box>
    </OpenProvider>
  )
}
