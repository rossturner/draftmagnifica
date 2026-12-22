import { Box } from '@mui/material'
import { navy } from '../theme.ts'
import { Header, LatestEdict, Objectives, Panel, PhasePanel, Track } from './parts.tsx'
import type { Screen } from './screen.ts'

export function Sideways({ screen, upright }: { screen: Screen; upright: boolean }) {
  return (
    <Box sx={{ height: upright ? 'auto' : '100dvh', minHeight: '100dvh', bgcolor: navy, display: 'flex', flexDirection: 'column', gap: '7px', p: '10px 22px', color: '#f1f1f3', fontSize: 14, lineHeight: 1.45, overflow: upright ? 'visible' : 'hidden' }}>
      <Header screen={screen} wide={false} />
      <Box sx={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'clamp(180px, 30vw, 240px) minmax(0, 1fr)' }, gap: '8px' }}>
        <Panel wide={false}><PhasePanel screen={screen} wide={false} /></Panel>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: '7px', minHeight: 0 }}>
          <Track screen={screen} wide={false} />
          {(screen.play.phase !== 'benediction' || screen.play.winner) && <LatestEdict screen={screen} />}
          <Objectives screen={screen} wide={false} upright={upright} />
        </Box>
      </Box>
    </Box>
  )
}
