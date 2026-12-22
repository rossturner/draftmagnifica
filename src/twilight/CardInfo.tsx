import { Box, Stack, Typography } from '@mui/material'
import { cardById, textOf } from '../../worker/twilight/cards.ts'
import { InfoText } from '../components/InfoText.tsx'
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
  const origin = useOrigin()
  const found = cardById.get(card)
  if (!found) return card
  return (
    <InfoText text={found.name} title={found.name} label={t.about(found.name)} width={420}>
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
    </InfoText>
  )
}
