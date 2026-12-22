import { Box, Button, Stack, Typography } from '@mui/material'
import { useState } from 'react'
import { cardById, kingById, STARTING_CARDS, STARTING_LIMITS, TECHNOLOGIES } from '../../worker/twilight/cards.ts'
import { answer, api } from '../api.ts'
import { copy } from '../copy.ts'
import { Refused } from '../game/BanRank.tsx'
import { bySeat, type Game } from '../game/model.ts'
import type { Change } from '../game/useChange.ts'
import { useBusy } from '../live/busy.ts'
import { gold } from '../theme.ts'
import { CardInfo } from './CardInfo.tsx'
import { ChoosingList } from './ChoosingList.tsx'
import { KingIcon } from './KingIcon.tsx'
import { byType, cardMeta, countOf, spliceTypes, startingProblem, toggled, typeOfCard } from './twilightModel.ts'
import { CardGroup, Dot, Side, SideBySide, StickyBar } from './layout.tsx'
import { SpliceCard } from './SpliceCard.tsx'

const s = copy.twilight.starting
const t = copy.twilight.cards
const dotOf = (card: string) => (cardById.has(card) ? cardMeta(cardById.get(card)!, () => '').dot : null)

function Slots({ game, cards }: { game: Game; cards: readonly string[] }) {
  const techs = cards.filter((card) => typeOfCard(card) === 'tech')
  const slots = spliceTypes.flatMap((type) => Array.from({ length: STARTING_LIMITS[type] }, (_, i) => ({ type, card: cards.filter((card) => typeOfCard(card) === type)[i] })))
  return (
    <Side label={s.panel}>
      {slots.map((slot, index) => {
        const tech = slot.card ? undefined : techs.shift()
        const card = slot.card ?? tech
        return (
          <Box key={index} sx={{ borderTop: 1, borderColor: 'divider', py: 0.75 }}>
            <Typography variant="body2" color="textSecondary" sx={{ fontSize: 13 }}>
              {tech ? s.techSlot(s.inPlaceOf[slot.type]!) : s.slot[slot.type]}
            </Typography>
            {card ? <CardInfo card={card} expansionIds={game.expansionIds} /> : <Typography variant="body2" color="textSecondary">{s.notChosen}</Typography>}
          </Box>
        )
      })}
    </Side>
  )
}

export function StartingCards({ game, change }: { game: Game; change: Change }) {
  const mine = game.twilight!.me!
  const saved = mine.starting
  const [chosen, setChosen] = useState<string[]>(saved ?? [])
  const [editing, setEditing] = useState(false)
  const dirty = saved === null ? chosen.length > 0 : editing
  useBusy(dirty)
  const kept = mine.splice!.kept.map((k) => k.card)
  const problem = startingProblem(chosen) === 'abilities' ? s.tooManyAbilities : startingProblem(chosen) === 'total' ? s.tooMany : ''
  const ready = !problem && chosen.length === STARTING_CARDS
  const sent = saved !== null && !editing
  const submit = () => change.mutate(() => answer<Game>(api.games[':gameId'].twilight.starting.$put({ param: { gameId: game.id }, json: { cards: chosen } })), { onSuccess: () => setEditing(false) })
  if (sent) {
    return (
      <Stack spacing={2.5}>
        <Typography>{s.sent}</Typography>
        <SideBySide>
          <Slots game={game} cards={saved} />
          <Box sx={{ minWidth: 0 }}>
            <Button variant="outlined" onClick={() => { setChosen(saved); setEditing(true) }}>
              {s.change}
            </Button>
          </Box>
        </SideBySide>
        <ChoosingList game={game} />
      </Stack>
    )
  }
  return (
    <Box>
      <Typography sx={{ mb: 0.75 }}>{s.prompt}</Typography>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
        {s.hidden}
      </Typography>
      <Refused change={change} />
      <SideBySide>
        <Slots game={game} cards={chosen} />
        <Box sx={{ minWidth: 0, display: 'grid', gap: 2 }}>
          {[...spliceTypes.map((type) => ({ type, title: t.titles[type]!, note: s.chosen(countOf(chosen, type), STARTING_LIMITS[type]), over: countOf(chosen, type) > STARTING_LIMITS[type], cards: kept.filter((card) => typeOfCard(card) === type) })), { type: 'tech', title: s.technologies, note: s.technologyHelp, over: false, cards: [...TECHNOLOGIES] as string[] }].map((group) => (
            <CardGroup key={group.type} title={group.title} note={group.note} noteColour={group.over ? 'error' : 'textSecondary'}>
              {group.cards.map((card) => (
                <SpliceCard key={card} card={card} value={card} control="checkbox" expansionIds={game.expansionIds} selected={chosen.includes(card)} onToggle={() => setChosen(toggled(chosen, card))} />
              ))}
            </CardGroup>
          ))}
        </Box>
      </SideBySide>
      <StickyBar>
        <Button variant="contained" size="large" disabled={!ready || change.isPending} onClick={submit}>
          {s.submit}
        </Button>
        <Typography sx={{ color: problem ? 'error.main' : 'text.primary' }}>{problem || s.total(chosen.length)}</Typography>
      </StickyBar>
      <Box sx={{ mt: 2 }}>
        <ChoosingList game={game} />
      </Box>
    </Box>
  )
}

export function StartingRevealed({ game }: { game: Game }) {
  const { starting } = game.twilight!
  const seated = bySeat(game.players.filter((p) => starting?.[p.id]))
  if (!starting) return null
  return (
    <Box>
      <Typography sx={{ mb: 1.75 }}>{s.revealed}</Typography>
      <Box component="ul" aria-label={s.revealedTitle} sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 1.25, p: 0, m: 0, listStyle: 'none' }}>
        {seated.map((player) => {
          const kingId = player.result?.kingId
          return (
            <Box component="li" key={player.id} sx={{ border: 1, borderColor: player.id === game.me?.playerId ? gold : 'divider', borderRadius: 1, px: 1.75, py: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                {kingId && <KingIcon kingId={kingId} size={34} expansionIds={game.expansionIds} />}
                <Box>
                  <Typography sx={{ fontWeight: 700, lineHeight: 1.3 }}>{player.name}</Typography>
                  <Typography variant="body2" color="textSecondary" sx={{ fontSize: 13 }}>
                    {kingById.get(kingId ?? '')?.name}
                  </Typography>
                </Box>
              </Box>
              {byType(starting[player.id]!).map((card) => (
                <Box key={card} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0 10px', borderTop: 1, borderColor: 'divider' }}>
                  <CardInfo card={card} expansionIds={game.expansionIds} />
                  <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.75, fontSize: 13, color: 'text.secondary' }}>
                    {dotOf(card) && <Dot colour={dotOf(card)!} />}
                    {t.kind[cardById.get(card)?.type ?? '']}
                  </Box>
                </Box>
              ))}
            </Box>
          )
        })}
      </Box>
    </Box>
  )
}
