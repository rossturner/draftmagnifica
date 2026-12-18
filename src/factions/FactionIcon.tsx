import { Box } from '@mui/material'
import type { KeyboardEvent, MouseEvent } from 'react'
import { copy } from '../copy.ts'
import { useCatalogue } from '../queries.ts'
import { useFactionInfo } from './context.ts'
import { factionIcon } from './links.ts'
import { inSentence } from './names.ts'

export function FactionIcon({ factionId, size = 28 }: { factionId: string; size?: number }) {
  const open = useFactionInfo()
  const { data: catalogue } = useCatalogue()
  const name = catalogue?.factions.find((f) => f.id === factionId)?.name
  const label = name ? copy.faction.about(inSentence(name)) : copy.faction.aboutUnnamed
  const show = (event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>) => {
    event.stopPropagation()
    event.preventDefault()
    open(factionId, event.currentTarget)
  }
  return (
    <Box
      component="span"
      role="button"
      tabIndex={0}
      aria-label={label}
      title={label}
      onClick={show}
      onMouseDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') show(event)
      }}
      sx={{ display: 'inline-flex', flexShrink: 0, cursor: 'pointer', borderRadius: '50%', '&:focus-visible': { outline: 2, outlineColor: 'primary.main' } }}
    >
      <img src={factionIcon(factionId)} alt="" width={size} height={size} style={{ objectFit: 'contain' }} />
    </Box>
  )
}
