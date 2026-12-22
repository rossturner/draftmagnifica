import { Button, ButtonBase, Dialog, DialogActions, DialogContent } from '@mui/material'
import { type ReactNode, useId, useState } from 'react'
import { homeSystemWithPlanetsOf } from '../../worker/map/build.ts'
import { type Tile, tiles } from '../../worker/map/tiles.ts'
import { TextButton } from '../components/InfoText.tsx'
import { copy } from '../copy.ts'
import { systemName } from '../map/labels.ts'
import { SystemInfo } from '../map/SystemInfo.tsx'

const about = copy.twilight.aboutHome

function HomeDialog({ tile, onClose }: { tile: Tile; onClose: () => void }) {
  const title = useId()
  const partners = (worm: string) => tiles.filter((other) => other.faction === tile.faction && other.id !== tile.id && other.worm.includes(worm))
  return (
    <Dialog open onClose={onClose} aria-labelledby={title} fullWidth maxWidth="xs">
      <DialogContent>
        <SystemInfo named titleId={title} lines={false} tile={tile} partners={partners} expansions={[]} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{copy.game.map.close}</Button>
      </DialogActions>
    </Dialog>
  )
}

export function HomeInfo({ tile, text }: { tile: Tile; text: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <TextButton text={text} label={about(text)} onOpen={() => setOpen(true)} />
      {open && <HomeDialog tile={tile} onClose={() => setOpen(false)} />}
    </>
  )
}

export function HomePicture({ factionId, children }: { factionId: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const tile = homeSystemWithPlanetsOf(factionId)
  if (!tile) return children
  const label = about(systemName(tile).name)
  return (
    <>
      <ButtonBase onClick={() => setOpen(true)} aria-label={label} title={label} sx={{ display: 'block', borderRadius: 1, '&:hover': { filter: 'brightness(1.25)' }, '&:focus-visible': { outline: 2, outlineColor: 'primary.main' } }}>
        {children}
      </ButtonBase>
      {open && <HomeDialog tile={tile} onClose={() => setOpen(false)} />}
    </>
  )
}
