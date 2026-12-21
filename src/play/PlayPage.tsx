import { Alert, Button, Dialog, DialogActions, DialogTitle } from '@mui/material'
import { useCallback, useState } from 'react'
import { TabbedPage } from '../components/TabbedPage.tsx'
import { useTab } from '../components/useTab.ts'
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
const icons = { round: 'M12 3a9 9 0 1 0 9 9M12 7v5l3 2', points: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6L12 16.7 6.6 19.6l1.1-6L3.2 9.4l6.1-.8z', map: 'M7 3h10l5 9-5 9H7l-5-9z', history: 'M4 6h16M4 12h16M4 18h10' }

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
  const [tab, setTab] = useTab(tabs)
  const recorder = useRecord(game)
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
      <TabbedPage title={game.title} label={p.tabsLabel} tabs={tabs} labels={p.tabs} icons={icons} tab={tab} onTab={setTab} details={(close) => <GameDetails game={game} onClose={close} />}>
        {closed && <Alert severity="info" onClose={() => setClosed(null)} sx={{ mb: 2 }}>{closed}</Alert>}
        {recorder.error && <Alert severity="error" onClose={recorder.clearError} sx={{ mb: 2 }}>{recorder.error.message}</Alert>}
        {body}
      </TabbedPage>
      {recorder.asking && <Repeat asking={recorder.asking} />}
      {open && <PlayDialog game={game} recorder={recorder} open={open} onOpen={show} onClose={() => setOpen(null)} onImpossible={impossible} />}
    </OpenProvider>
  )
}
