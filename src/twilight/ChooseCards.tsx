import { Alert, Box, Button, Radio, RadioGroup, Stack, Typography } from '@mui/material'
import { useId, useState } from 'react'
import { answer, api } from '../api.ts'
import { copy } from '../copy.ts'
import { Refused } from '../game/BanRank.tsx'
import { type Game, playerName } from '../game/model.ts'
import type { Change } from '../game/useChange.ts'
import { useBusy } from '../live/busy.ts'
import { chosenTile, gold } from '../theme.ts'
import { CardIcon, HomeSystem, PartsRow, PriorityNumber, StartingUnits } from './CardParts.tsx'
import { ChoosingList } from './ChoosingList.tsx'
import { useCardName } from './useCardName.ts'

const c = copy.twilight.choose

export function KeptCards({ cards }: { cards: readonly string[] }) {
  const name = useCardName()
  return (
    <Box>
      <Typography variant="subtitle2" component="h3" sx={{ mb: 1 }}>
        {c.kept}
      </Typography>
      <Stack component="ul" spacing={1} sx={{ p: 0, m: 0, listStyle: 'none' }}>
        {cards.map((card) => (
          <Box component="li" key={card} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 18px', border: 1, borderColor: 'divider', borderRadius: 1, px: 1.75, py: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 140 }}>
              <CardIcon card={card} size={22} />
              <Typography variant="body2">{copy.twilight.card(name(card))}</Typography>
            </Box>
            <PartsRow priority={card} home={card} units={card} />
          </Box>
        ))}
      </Stack>
    </Box>
  )
}

function HandCard({ card, selected, value }: { card: string; selected: boolean; value: string }) {
  const name = useCardName()
  const id = useId()
  const nameId = `${id}-name`
  return (
    <Box sx={{ border: 2, borderColor: selected ? gold : 'divider', bgcolor: selected ? chosenTile : 'transparent', borderRadius: 1, overflow: 'hidden' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 1, borderBottom: 1, borderColor: 'divider' }}>
        <Radio value={value} size="small" sx={{ p: 0.5 }} slotProps={{ input: { id, 'aria-labelledby': nameId } }} />
        <CardIcon card={card} />
        <Typography id={nameId} component="label" htmlFor={id} variant="body2" sx={{ flexGrow: 1, cursor: 'pointer', py: 0.5 }}>
          {copy.twilight.card(name(card))}
        </Typography>
      </Box>
      <Box component="label" htmlFor={id} sx={{ display: 'block', cursor: 'pointer' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, px: 1.75, py: 1.25, borderBottom: 1, borderColor: 'divider' }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {copy.twilight.parts.priority.title}
          </Typography>
          <PriorityNumber card={card} />
        </Box>
        <Box sx={{ px: 1.75, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
          <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
            {copy.twilight.parts.home.title}
          </Typography>
          <Box sx={{ display: 'flex', justifyContent: 'center' }}>
            <HomeSystem card={card} />
          </Box>
        </Box>
        <Box sx={{ px: 1.75, pt: 1.5, pb: 1.75 }}>
          <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.75 }}>
            {copy.twilight.parts.units.title}
          </Typography>
          <StartingUnits card={card} />
        </Box>
      </Box>
    </Box>
  )
}

function HandPicker({ game, change, hand, kept }: { game: Game; change: Change; hand: readonly string[]; kept: number }) {
  const [selected, setSelected] = useState<string | null>(null)
  const name = useCardName()
  useBusy(selected !== null)
  const next = playerName(game, game.twilight!.me!.passesTo) || copy.twilight.next
  const keep = () =>
    change.mutate(() => answer<Game>(api.games[':gameId'].twilight.keeps.$post({ param: { gameId: game.id }, json: { card: selected!, held: kept } })), { onSuccess: () => setSelected(null) })
  return (
    <Box>
      <Typography sx={{ mb: 0.75 }}>{c.prompt(next)}</Typography>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
        {c.hidden}
      </Typography>
      <Refused change={change} />
      <RadioGroup aria-label={c.hand} value={selected ?? ''} onChange={(event) => setSelected(event.target.value)} sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 270px), 1fr))' }}>
        {hand.map((card) => (
          <HandCard key={card} card={card} value={card} selected={selected === card} />
        ))}
      </RadioGroup>
      <Button variant="contained" size="large" disabled={!selected || change.isPending} onClick={keep} sx={{ mt: 2 }}>
        {selected ? c.keep(name(selected)) : c.none}
      </Button>
    </Box>
  )
}

export function ChooseCards({ game, change }: { game: Game; change: Change }) {
  const mine = game.twilight!.me
  return (
    <Stack spacing={2.5}>
      {!mine && <Alert severity="info">{c.organiser}</Alert>}
      {mine?.hand && <HandPicker key={mine.hand.join()} game={game} change={change} hand={mine.hand} kept={mine.kept.length} />}
      {mine && !mine.hand && <Typography>{mine.kept.length === 3 ? c.finished : c.waiting}</Typography>}
      {mine && mine.kept.length > 0 && <KeptCards cards={mine.kept.map((k) => k.card)} />}
      <ChoosingList game={game} />
    </Stack>
  )
}
