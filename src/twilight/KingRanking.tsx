import { Box, Button, IconButton, Stack, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { kingById, kings } from '../../worker/twilight/cards.ts'
import { copy } from '../copy.ts'
import { useColourName } from '../factions/names.ts'
import { numberWord } from '../game/model.ts'
import { gold } from '../theme.ts'
import { KingIcon } from './KingIcon.tsx'
import { KingUnits } from './KingInfo.tsx'

const k = copy.twilight.kings

export function KingCard({ kingId, expansionIds, action }: { kingId: string; expansionIds: readonly string[]; action?: ReactNode }) {
  const colourName = useColourName()
  const king = kingById.get(kingId)!
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', border: 1, borderColor: 'divider', borderRadius: 1, p: 1.75 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.25 }}>
        <KingIcon kingId={kingId} size={36} expansionIds={expansionIds} />
        <Box>
          <Typography sx={{ fontWeight: 700, lineHeight: 1.3 }}>{king.name}</Typography>
          <Typography variant="caption" color="textSecondary">
            {k.line(colourName(king.colour), king.commodities)}
          </Typography>
        </Box>
      </Stack>
      <Box sx={{ flexGrow: 1, mb: action ? 1.5 : 0 }}>
        <KingUnits kingId={kingId} expansionIds={expansionIds} />
      </Box>
      {action}
    </Box>
  )
}

export function KingRanking({ ranked, onChange, minimum, expansionIds }: { ranked: readonly string[]; onChange: (ranked: string[]) => void; minimum: number; expansionIds: readonly string[] }) {
  const move = (index: number, by: number) => {
    const next = [...ranked]
    const [king] = next.splice(index, 1)
    next.splice(index + by, 0, king!)
    onChange(next)
  }
  const name = (id: string) => kingById.get(id)!.name
  return (
    <Box>
      <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700 }}>
        {k.title}
      </Typography>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 1.5 }}>
        {k.help(numberWord(minimum))}
      </Typography>
      {ranked.length > 0 && (
        <Box component="ol" aria-label={k.ranked} sx={{ listStyle: 'none', m: 0, mb: 2, p: 0 }}>
          {ranked.map((id, index) => (
            <Box component="li" key={id} sx={{ display: 'flex', alignItems: 'center', gap: 0.75, borderBottom: 1, borderColor: 'divider', minHeight: 48 }}>
              <Box component="span" sx={{ width: 20, fontWeight: 700, color: gold }}>
                {index + 1}
              </Box>
              <KingIcon kingId={id} size={30} expansionIds={expansionIds} />
              <Typography sx={{ flex: 1, minWidth: 0, fontWeight: 600, pl: 0.5 }}>{name(id)}</Typography>
              <IconButton size="small" aria-label={k.up(name(id))} disabled={index === 0} onClick={() => move(index, -1)}>
                {copy.symbols.up}
              </IconButton>
              <IconButton size="small" aria-label={k.down(name(id))} disabled={index === ranked.length - 1} onClick={() => move(index, 1)}>
                {copy.symbols.down}
              </IconButton>
              <IconButton size="small" aria-label={k.remove(name(id))} onClick={() => onChange(ranked.filter((other) => other !== id))}>
                {copy.symbols.remove}
              </IconButton>
            </Box>
          ))}
        </Box>
      )}
      <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))' }}>
        {kings
          .filter((king) => !ranked.includes(king.id))
          .map((king) => (
            <KingCard
              key={king.id}
              kingId={king.id}
              expansionIds={expansionIds}
              action={
                <Button variant="outlined" size="small" aria-label={k.rank(king.name)} onClick={() => onChange([...ranked, king.id])} sx={{ alignSelf: 'flex-start' }}>
                  {ranked.length ? k.as(ranked.length + 1) : k.first}
                </Button>
              }
            />
          ))}
      </Box>
    </Box>
  )
}
