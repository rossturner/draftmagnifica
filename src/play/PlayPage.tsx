import { Alert, Button, Dialog, DialogActions, DialogTitle, useMediaQuery, useTheme } from '@mui/material'
import { useCallback, useState } from 'react'
import { TabbedPage } from '../components/TabbedPage.tsx'
import { useTab } from '../components/useTab.ts'
import { copy } from '../copy.ts'
import type { Game } from '../game/model.ts'
import { useBusy } from '../live/busy.ts'
import { CardsTab } from './CardsTab.tsx'
import { GameDetails } from './GameDetails.tsx'
import { HistoryTab } from './HistoryTab.tsx'
import { MapTab } from './MapTab.tsx'
import { type Open, OpenProvider } from './open.ts'
import { PlayDialog } from './PlayDialogs.tsx'
import { PointsTab } from './PointsTab.tsx'
import { RoundTab } from './RoundTab.tsx'
import { icons, tabsFor } from './tabs.ts'
import { type Recorder, useRecord } from './useRecord.ts'

const p = copy.play

function Repeat({ asking }: { asking: NonNullable<Recorder['asking']> }) {
  useBusy(true)
  return (
    <Dialog open onClose={asking.cancel} aria-labelledby="repeat-title">
      <DialogTitle id="repeat-title">{asking.message}</DialogTitle>
      <DialogActions>
        <Button onClick={asking.cancel}>{copy.game.cancel}</Button>
        <Button variant="contained" onClick={asking.again}>{asking.kind === 'edict' ? p.edicts.again : p.points.again}</Button>
      </DialogActions>
    </Dialog>
  )
}

export function PlayPage({ game }: { game: Game }) {
  const tabs = tabsFor(game.mode)
  const [tab, setTab] = useTab(tabs)
  const wide = useMediaQuery(useTheme().breakpoints.up('md'), { noSsr: true })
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
    cards: <CardsTab game={game} recorder={recorder} />,
    map: <MapTab game={game} />,
    history: <HistoryTab game={game} recorder={recorder} />,
  }[tab]
  return (
    <OpenProvider value={show}>
      <TabbedPage title={game.title} label={p.tabsLabel} tabs={tabs} labels={p.tabs} icons={icons} tab={tab} onTab={setTab} tabsOnTop={wide} details={(close) => <GameDetails game={game} onClose={close} />}>
        {closed && <Alert severity="info" onClose={() => setClosed(null)} sx={{ mb: 2 }}>{closed}</Alert>}
        {recorder.error && <Alert severity="error" onClose={recorder.clearError} sx={{ mb: 2 }}>{recorder.error.message}</Alert>}
        {body}
      </TabbedPage>
      {recorder.asking && <Repeat asking={recorder.asking} />}
      {open && <PlayDialog game={game} recorder={recorder} open={open} onOpen={show} onClose={() => setOpen(null)} onImpossible={impossible} />}
    </OpenProvider>
  )
}
