import { Box } from '@mui/material'
import { useState } from 'react'
import { copy } from '../copy.ts'
import { systemsOn } from '../map/scene.ts'
import { paper } from '../theme.ts'
import { GameMapView, MapActions } from './GameMap.tsx'
import type { DrawnMap } from './gameMap.ts'
import type { Game } from './model.ts'
import { mapHeight, stays as staying } from './stepLayout.ts'
import { SystemDialog } from './SystemDialog.tsx'

type StepMapProps = { game: Game; drawn: DrawnMap; selected?: string | null; open?: readonly string[]; onSelect: (key: string | null) => void; onEnlarge: () => void; stays?: boolean }

export function StepMap({ game, drawn, stays, selected, open, onSelect, onEnlarge }: StepMapProps) {
  return (
    <Box role="group" aria-label={copy.game.place.map} sx={{ ...mapHeight, bgcolor: paper, ...(stays && staying.whole) }}>
      <GameMapView
        drawn={drawn}
        selected={selected}
        onSelect={onSelect}
        open={open}
        height="var(--map-height)"
        controls="below"
        actions={<MapActions game={game} drawn={drawn} onEnlarge={onEnlarge} />}
        boardSx={{ bgcolor: paper, ...(stays && staying.map) }}
      />
    </Box>
  )
}

export function WaitingMap({ game, drawn, onEnlarge }: { game: Game; drawn: DrawnMap; onEnlarge: () => void }) {
  const [details, setDetails] = useState<{ key: string } | null>(null)
  const { find } = systemsOn(drawn.map, drawn.saved.expansions)
  return (
    <>
      <StepMap game={game} drawn={drawn} onSelect={(key) => key && find(key) && setDetails({ key })} onEnlarge={onEnlarge} />
      {details && <SystemDialog game={game} drawn={drawn} at={details} onClose={() => setDetails(null)} />}
    </>
  )
}
