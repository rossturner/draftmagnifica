import { Box, Popover, Stack, Typography } from '@mui/material'
import { type ReactNode, useCallback, useState } from 'react'
import { kingById } from '../../worker/twilight/cards.ts'
import { infoPopover } from '../components/infoPopover.ts'
import { copy } from '../copy.ts'
import { useColourName } from '../factions/names.ts'
import { KingInfoContext } from './context.ts'
import { kingIcon, unitStats } from './twilightModel.ts'

const k = copy.twilight.kings

type Unit = Parameters<typeof unitStats>[0] & { name: string; text: string }

function UnitText({ title, unit }: { title: string; unit: Unit }) {
  return (
    <Box>
      <Typography variant="subtitle2" component="h3">
        {title}
      </Typography>
      <Typography variant="body2" color="textSecondary">
        {unitStats(unit)}
      </Typography>
      <Typography variant="body2">{unit.text}</Typography>
    </Box>
  )
}

export function KingUnits({ kingId, expansionIds }: { kingId: string; expansionIds?: readonly string[] }) {
  const king = kingById.get(kingId)
  if (!king) return null
  return (
    <Stack spacing={1}>
      <UnitText title={k.flagship(king.flagship.name)} unit={king.flagship} />
      {(!expansionIds || expansionIds.includes('pok')) && <UnitText title={k.mech(king.mech.name)} unit={king.mech} />}
    </Stack>
  )
}

export function KingInfo({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<{ kingId: string; anchor: HTMLElement; expansionIds?: readonly string[] } | null>(null)
  const colourName = useColourName()
  const open = useCallback((kingId: string, anchor: HTMLElement, expansionIds?: readonly string[]) => setShown({ kingId, anchor, expansionIds }), [])
  const king = shown ? kingById.get(shown.kingId) : undefined
  return (
    <KingInfoContext.Provider value={open}>
      {children}
      <Popover
        open={!!king}
        anchorEl={shown?.anchor}
        onClose={() => setShown(null)}
        {...infoPopover(king?.name, 360)}
      >
        {king && (
          <Stack spacing={1.5}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <img src={kingIcon(king.id)} alt="" width={56} height={56} />
              <Box>
                <Typography variant="h6" component="p" sx={{ lineHeight: 1.2 }}>
                  {king.name}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  {k.line(colourName(king.colour), king.commodities)}
                </Typography>
              </Box>
            </Stack>
            <KingUnits kingId={king.id} expansionIds={shown?.expansionIds} />
          </Stack>
        )}
      </Popover>
    </KingInfoContext.Provider>
  )
}
