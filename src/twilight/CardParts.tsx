import { Box, Typography } from '@mui/material'
import { homeTileOf } from '../../worker/map/build.ts'
import { KELERES, referenceById } from '../../worker/twilight/cards.ts'
import { copy } from '../copy.ts'
import { FactionIcon } from '../factions/FactionIcon.tsx'
import { factionIcon } from '../factions/links.ts'
import { SystemTile } from '../map/SystemTile.tsx'
import { cinzel, gold } from '../theme.ts'
import { HomePicture } from './HomeInfo.tsx'
import { unitName, unitsText } from './twilightModel.ts'

export function CardIcon({ card, size = 26 }: { card: string; size?: number }) {
  return card === KELERES ? <Box component="img" src={factionIcon(card)} alt="" sx={{ width: size, height: size, flexShrink: 0, objectFit: 'contain' }} /> : <FactionIcon factionId={card} size={size} />
}

export function PriorityNumber({ card, size = 32 }: { card: string; size?: number }) {
  return (
    <Typography component="span" sx={{ fontFamily: cinzel, fontWeight: 600, fontSize: size, lineHeight: 1.1, color: gold }}>
      {referenceById.get(card)?.priority}
    </Typography>
  )
}

export function HomeSystem({ card, width = 206 }: { card: string; width?: number }) {
  const tile = card === KELERES ? undefined : homeTileOf(card)
  if (!tile) return <Typography variant="body2">{copy.twilight.homeDrawn}</Typography>
  return (
    <Box sx={{ width, maxWidth: '100%' }}>
      <SystemTile id={tile} named />
    </Box>
  )
}

export function StartingUnits({ card }: { card: string }) {
  return (
    <Box component="ul" sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '2px 12px', m: 0, p: 0, listStyle: 'none', fontSize: '0.875rem' }}>
      {referenceById.get(card)?.startingUnits.map(({ unit, count }) => (
        <Box component="li" key={unit} sx={{ display: 'flex', gap: 1 }}>
          <Box component="span" sx={{ fontWeight: 700, color: gold, minWidth: 10 }}>
            {count}
          </Box>
          <span>{unitName(unit, count)}</span>
        </Box>
      ))}
    </Box>
  )
}

export function PartsRow({ priority, home, units, homeNote, priorityTitle, unitsBasis = 220 }: { priority: string; home: string; units: string; homeNote?: string | false; priorityTitle?: string; unitsBasis?: number }) {
  return (
    <>
      <Box title={priorityTitle} sx={{ minWidth: 28 }}>
        <PriorityNumber card={priority} size={22} />
      </Box>
      <Box>
        <HomePicture factionId={home}>
          <HomeSystem card={home} width={74} />
        </HomePicture>
        {homeNote && (
          <Typography variant="caption" color="textSecondary">
            {homeNote}
          </Typography>
        )}
      </Box>
      <Typography variant="body2" sx={{ flex: `1 1 ${unitsBasis}px` }}>
        {unitsText(referenceById.get(units)?.startingUnits ?? [])}
      </Typography>
    </>
  )
}
