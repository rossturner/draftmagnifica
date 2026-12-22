import { Alert, Box, Button, RadioGroup, Stack, Typography } from '@mui/material'
import { useState } from 'react'
import { objectiveById } from '../../worker/play/cards.ts'
import { cardById, kingById, SPLICE_CARDS, SPLICE_LIMITS } from '../../worker/twilight/cards.ts'
import { answer, api } from '../api.ts'
import { copy } from '../copy.ts'
import { Refused } from '../game/BanRank.tsx'
import { StartGame } from '../play/StartGame.tsx'
import { type Game, myPlayer } from '../game/model.ts'
import type { Change } from '../game/useChange.ts'
import { useBusy } from '../live/busy.ts'
import { CardInfo } from './CardInfo.tsx'
import { ChoosingList } from './ChoosingList.tsx'
import { KingIcon } from './KingIcon.tsx'
import { CardGroup, type Kept, Side, SideBySide, StickyBar } from './layout.tsx'
import { SpliceCard } from './SpliceCard.tsx'
import { spliceTypes, typeOfCard } from './twilightModel.ts'
import { StartingCards, StartingRevealed } from './StartingCards.tsx'

const s = copy.twilight.splice
const t = copy.twilight.cards
const startingText = copy.twilight.starting

function Facts({ game }: { game: Game }) {
  const king = kingById.get(myPlayer(game)?.result?.kingId ?? '')
  const objectives = game.twilight!.objectives
  if (!king && objectives.length === 0) return null
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 1.25, mb: 2.25 }}>
      {king && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, border: 1, borderColor: 'divider', borderRadius: 1, px: 1.5, py: 1 }}>
          <KingIcon kingId={king.id} size={34} expansionIds={game.expansionIds} />
          <Box>
            <Typography variant="body2" color="textSecondary" sx={{ display: 'block', fontSize: 13 }}>
              {s.king}
            </Typography>
            <Typography sx={{ fontWeight: 600 }}>{king.name}</Typography>
          </Box>
        </Box>
      )}
      {objectives.map((id) => (
        <Box key={id} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, px: 1.75, py: 1.25 }}>
          <Typography variant="body2" color="textSecondary" sx={{ fontSize: 13 }}>
            {s.objective}
          </Typography>
          <Typography sx={{ fontWeight: 600 }}>{objectiveById.get(id)?.name ?? id}</Typography>
          <Typography variant="body2">{objectiveById.get(id)?.condition}</Typography>
        </Box>
      ))}
    </Box>
  )
}

function KeptPanel({ game, kept }: { game: Game; kept: readonly Kept[] }) {
  return (
    <Side label={s.kept}>
      {spliceTypes.map((type) => {
        const cards = kept.filter((k) => typeOfCard(k.card) === type)
        const max = SPLICE_LIMITS[type]
        return (
          <Box key={type} sx={{ borderTop: 1, borderColor: 'divider', pt: 1, pb: 0.5 }}>
            <Typography variant="body2" color="textSecondary" sx={{ fontSize: 13 }}>
              {s.keptKind(t.titles[type]!, cards.length, max)}
            </Typography>
            {Array.from({ length: max }, (_, i) => cards[i]).map((entry, i) => (
              <Box key={i} sx={{ display: 'flex', alignItems: 'center', minHeight: 36 }}>
                {entry ? (
                  <>
                    <CardInfo card={entry.card} expansionIds={game.expansionIds} />
                    {entry.automatic && (
                      <Typography variant="caption" color="primary" sx={{ ml: 1 }}>
                        {s.automatic}
                      </Typography>
                    )}
                  </>
                ) : (
                  <Typography variant="body2" color="textSecondary">
                    {t.none[type]}
                  </Typography>
                )}
              </Box>
            ))}
          </Box>
        )
      })}
    </Side>
  )
}

function Passing({ game, change, hand, kept }: { game: Game; change: Change; hand: readonly string[]; kept: readonly Kept[] }) {
  const [selected, setSelected] = useState<string | null>(null)
  useBusy(selected !== null)
  const keep = () =>
    change.mutate(() => answer<Game>(api.games[':gameId'].twilight.splice.keeps.$post({ param: { gameId: game.id }, json: { card: selected!, held: kept.length } })), { onSuccess: () => setSelected(null) })
  const held = (type: string) => kept.filter((k) => typeOfCard(k.card) === type).length
  return (
    <Box>
      <Typography sx={{ mb: 0.75 }}>{s.prompt}</Typography>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
        {s.hidden}
      </Typography>
      <Refused change={change} />
      <SideBySide>
        <KeptPanel game={game} kept={kept} />
        <RadioGroup aria-label={copy.twilight.choose.hand} value={selected ?? ''} onChange={(event) => setSelected(event.target.value)} sx={{ minWidth: 0, gap: 2 }}>
          {spliceTypes.map((type) => {
            const cards = hand.filter((card) => typeOfCard(card) === type)
            const full = held(type) >= SPLICE_LIMITS[type]
            if (cards.length === 0) return null
            return (
              <CardGroup key={type} title={t.titles[type]!} note={full ? s.full(SPLICE_LIMITS[type]) : s.have(held(type), SPLICE_LIMITS[type])} noteColour={full ? 'primary' : 'textSecondary'}>
                {cards.map((card) => (
                  <SpliceCard key={card} card={card} value={card} control="radio" expansionIds={game.expansionIds} selected={selected === card} disabled={full} />
                ))}
              </CardGroup>
            )
          })}
        </RadioGroup>
      </SideBySide>
      <StickyBar>
        <Button variant="contained" size="large" disabled={!selected || change.isPending} onClick={keep}>
          {selected ? s.keep(cardById.get(selected)?.name ?? selected) : s.none}
        </Button>
      </StickyBar>
    </Box>
  )
}

export function Splice({ game, change, state }: { game: Game; change: Change; state: 'now' | 'done' }) {
  const { phase, me: mine } = game.twilight!
  const startNow = () => change.mutate(() => answer<Game>(api.games[':gameId'].twilight.splice.$post({ param: { gameId: game.id } })))
  if (state === 'done' || phase === 'done') return <StartingRevealed game={game} />
  if (phase === 'map') {
    return (
      <Stack spacing={2}>
        <Typography>{game.isOrganiser ? s.mapOrganiser : s.mapPlayer}</Typography>
        <Refused change={change} />
        {game.isOrganiser && (
          <Box>
            <Button variant="contained" onClick={startNow} disabled={change.isPending}>
              {s.start}
            </Button>
          </Box>
        )}
        {game.isOrganiser && <StartGame game={game} quiet />}
      </Stack>
    )
  }
  const hand = mine?.splice
  return (
    <Stack spacing={0}>
      <Facts game={game} />
      {!mine && (
        <Stack spacing={2.5}>
          <Alert severity="info">{phase === 'starting' ? startingText.organiser : s.organiser}</Alert>
          <ChoosingList game={game} />
        </Stack>
      )}
      {mine && phase === 'starting' && <StartingCards game={game} change={change} />}
      {mine && phase === 'splice' && hand?.hand && <Passing key={hand.hand.join()} game={game} change={change} hand={hand.hand} kept={hand.kept} />}
      {mine && phase === 'splice' && !hand?.hand && (
        <Stack spacing={2}>
          <Typography>{hand!.kept.length === SPLICE_CARDS ? s.finished : s.waiting}</Typography>
          <SideBySide>
            <KeptPanel game={game} kept={hand!.kept} />
          </SideBySide>
        </Stack>
      )}
      {mine && phase !== 'starting' && <ChoosingList game={game} />}
      {game.isOrganiser && <Box sx={{ mt: 2.5 }}><StartGame game={game} quiet /></Box>}
    </Stack>
  )
}
