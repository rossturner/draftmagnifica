import { Box, Button, Popover, Stack, Typography } from '@mui/material'
import { useState } from 'react'
import { cardById, textOf } from '../../worker/twilight/cards.ts'
import { infoPopover } from '../components/infoPopover.ts'
import { copy } from '../copy.ts'
import { useOrigin } from './useCardName.ts'
import { cardLine } from './twilightModel.ts'

const t = copy.twilight.cards

export function CardText({ card, expansionIds }: { card: string; expansionIds: readonly string[] }) {
  const found = cardById.get(card)
  return found ? (
    <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>
      {textOf(found, expansionIds)}
    </Typography>
  ) : null
}

export function CardInfo({ card, expansionIds }: { card: string; expansionIds: readonly string[] }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const origin = useOrigin()
  const found = cardById.get(card)
  if (!found) return card
  return (
    <>
      <Button
        variant="text"
        color="inherit"
        onClick={(event) => setAnchor(event.currentTarget)}
        aria-label={t.about(found.name)}
        sx={{ minHeight: 40, p: 0, justifyContent: 'flex-start', textAlign: 'left', fontWeight: 600, textDecoration: 'underline', textDecorationColor: 'rgba(226,180,90,0.6)', textUnderlineOffset: 4 }}
      >
        {found.name}
      </Button>
      <Popover open={!!anchor} anchorEl={anchor} onClose={() => setAnchor(null)} {...infoPopover(found.name, 420)}>
        <Stack spacing={1}>
          <Box>
            <Typography variant="h6" component="p" sx={{ lineHeight: 1.2 }}>
              {found.name}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              {cardLine(found, origin).text}
            </Typography>
          </Box>
          <CardText card={card} expansionIds={expansionIds} />
        </Stack>
      </Popover>
    </>
  )
}
