import { Box } from '@mui/material'
import { useSyncExternalStore } from 'react'
import { useParams } from 'react-router'
import { isGone } from '../api.ts'
import { copy } from '../copy.ts'
import { useLive } from '../live/useLive.ts'
import { useScreen } from '../queries.ts'
import { navy } from '../theme.ts'
import { grey, type Screen } from './screen.ts'
import { Sideways } from './Sideways.tsx'
import { useWakeLock } from './useWakeLock.ts'
import { Wide } from './Wide.tsx'

const subscribe = (listener: () => void) => {
  window.addEventListener('resize', listener)
  return () => window.removeEventListener('resize', listener)
}
const windowWidth = () => window.innerWidth
const windowHeight = () => window.innerHeight

function Message({ text }: { text: string }) {
  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: navy, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3, textAlign: 'center', fontSize: 'clamp(1.1rem, 2.5vw, 2rem)' }}>
      {text}
    </Box>
  )
}

export function ScreenPage() {
  const { gameId = '' } = useParams()
  const live = useLive(gameId, { screen: true })
  const { data, error } = useScreen(gameId, live === 'lost')
  useWakeLock()
  const width = useSyncExternalStore(subscribe, windowWidth)
  const height = useSyncExternalStore(subscribe, windowHeight)
  if (error && (!data || isGone(error))) return <Message text={error.message} />
  if (!data) return <Box sx={{ minHeight: '100dvh', bgcolor: navy }} />
  if (!data.play) return <Message text={copy.screen.notStarted} />
  const screen = data as Screen
  return (
    <>
      {width >= 900 && width > height ? <Wide screen={screen} width={width} height={height} /> : <Sideways screen={screen} upright={height > width} />}
      {live === 'lost' && <Box role="status" sx={{ position: 'fixed', right: 8, bottom: 6, fontSize: 13, color: grey, bgcolor: navy, px: 1, borderRadius: 1, zIndex: 1 }}>{copy.live.lost}</Box>}
    </>
  )
}
