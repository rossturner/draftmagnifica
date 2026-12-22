import { ButtonBase, Popover } from '@mui/material'
import { type ReactNode, useState } from 'react'
import { homeSystemWithPlanetsOf } from '../../worker/map/build.ts'
import { type Tile, tiles } from '../../worker/map/tiles.ts'
import { InfoText } from '../components/InfoText.tsx'
import { infoPopover } from '../components/infoPopover.ts'
import { copy } from '../copy.ts'
import { systemName } from '../map/labels.ts'
import { SystemInfo } from '../map/SystemInfo.tsx'

const WIDTH = 340
const about = copy.twilight.aboutHome

function Details({ tile }: { tile: Tile }) {
  const partners = (worm: string) => tiles.filter((other) => other.faction === tile.faction && other.id !== tile.id && other.worm.includes(worm))
  return <SystemInfo named lines={false} tile={tile} partners={partners} expansions={[]} />
}

export function HomeInfo({ tile, text }: { tile: Tile; text: string }) {
  return (
    <InfoText text={text} title={systemName(tile).name} label={about(text)} width={WIDTH}>
      <Details tile={tile} />
    </InfoText>
  )
}

export function HomePicture({ factionId, children }: { factionId: string; children: ReactNode }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const tile = homeSystemWithPlanetsOf(factionId)
  if (!tile) return children
  const { name } = systemName(tile)
  return (
    <>
      <ButtonBase onClick={(event) => setAnchor(event.currentTarget)} aria-label={about(name)} title={about(name)} sx={{ display: 'block', borderRadius: 1, '&:hover': { filter: 'brightness(1.25)' }, '&:focus-visible': { outline: 2, outlineColor: 'primary.main' } }}>
        {children}
      </ButtonBase>
      <Popover open={!!anchor} anchorEl={anchor} onClose={() => setAnchor(null)} {...infoPopover(name, WIDTH)}>
        <Details tile={tile} />
      </Popover>
    </>
  )
}
