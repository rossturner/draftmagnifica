import { Box, Checkbox, Radio, Typography } from '@mui/material'
import { useId } from 'react'
import { cardById } from '../../worker/twilight/cards.ts'
import { copy } from '../copy.ts'
import { chosenTile, gold } from '../theme.ts'
import { CardText } from './CardInfo.tsx'
import { Dot } from './layout.tsx'
import { useOrigin } from './useCardName.ts'
import { cardMeta } from './twilightModel.ts'

export function CardMeta({ card }: { card: string }) {
  const origin = useOrigin()
  const found = cardById.get(card)
  if (!found) return null
  const { dot, parts } = cardMeta(found, origin)
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '2px 7px', fontSize: 13, color: 'text.secondary' }}>
      {dot && <Dot colour={dot} />}
      {parts.join(copy.symbols.separator)}
    </Box>
  )
}

export function SpliceCard({ card, expansionIds, control, selected, disabled, value, onToggle }: { card: string; expansionIds: readonly string[]; control: 'radio' | 'checkbox'; selected: boolean; disabled?: boolean; value: string; onToggle?: () => void }) {
  const id = useId()
  const nameId = `${id}-name`
  const found = cardById.get(card)
  return (
    <Box component="label" htmlFor={id} sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, border: 1, borderColor: selected ? gold : 'divider', boxShadow: selected ? `inset 0 0 0 1px ${gold}` : 'none', bgcolor: selected ? chosenTile : 'transparent', borderRadius: 1, px: 1.75, py: 1.5, opacity: disabled ? 0.6 : 1, cursor: disabled ? 'default' : 'pointer' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        {control === 'radio' ? (
          <Radio size="small" value={value} disabled={disabled} sx={{ p: 0.5 }} slotProps={{ input: { id, 'aria-labelledby': nameId } }} />
        ) : (
          <Checkbox size="small" value={value} checked={selected} onChange={onToggle} sx={{ p: 0.5 }} slotProps={{ input: { id, 'aria-labelledby': nameId } }} />
        )}
        <Typography id={nameId} component="span" sx={{ fontWeight: 700, lineHeight: 1.3 }}>
          {found?.name ?? card}
        </Typography>
      </Box>
      <CardMeta card={card} />
      <CardText card={card} expansionIds={expansionIds} />
    </Box>
  )
}
