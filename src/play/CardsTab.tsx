import { Box, Button, Stack, Typography } from '@mui/material'
import { useState } from 'react'
import { cardById, kingById, type GameCard } from '../../worker/twilight/cards.ts'
import { copy } from '../copy.ts'
import { useColourName } from '../factions/names.ts'
import { type Game, type GamePlayer, myPlayer } from '../game/model.ts'
import { PlayerIcon } from '../game/PlayerName.tsx'
import { CardInfo, CardText } from '../twilight/CardInfo.tsx'
import { KingIcon } from '../twilight/KingIcon.tsx'
import { Dot } from '../twilight/layout.tsx'
import { cardLine, unitName, unitStats } from '../twilight/twilightModel.ts'
import { useOrigin } from '../twilight/useCardName.ts'
import { cinzel, gold, outline, paper } from '../theme.ts'
import { useOpen } from './open.ts'
import { UndoLatest } from './UndoLatest.tsx'
import type { Recorder } from './useRecord.ts'

const c = copy.play.cards
const order = ['ability', 'upgrade', 'genome', 'paradigm', 'tech']
const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 1.5 }
const boxed = { border: 1, borderColor: outline, borderRadius: 1, bgcolor: paper, p: 1.5 }

interface Held { id: string; card: GameCard | undefined }
const rank = ({ card }: Held) => (card ? order.indexOf(card.type) : order.length)
const sorted = (cards: readonly string[]): Held[] => cards.map((id) => ({ id, card: cardById.get(id) })).sort((a, b) => rank(a) - rank(b))

function Heading({ game, player, big }: { game: Game; player: GamePlayer; big?: boolean }) {
  const colour = useColourName()
  const king = kingById.get(player.result?.kingId ?? '')
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
      {king && <KingIcon kingId={king.id} size={big ? 48 : 34} expansionIds={game.expansionIds} />}
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontWeight: 700, lineHeight: 1.3, ...(big ? { fontFamily: cinzel, fontSize: '1.4rem' } : {}) }}>{player.name}</Typography>
        {king && <Typography variant="body2" color="textSecondary">{`${king.name}, ${copy.twilight.kings.line(colour(king.colour), king.commodities)}`}</Typography>}
      </Box>
    </Stack>
  )
}

function Short({ card }: { card: GameCard }) {
  const { dot } = cardLine(card, () => '')
  const label = card.type === 'upgrade' && card.unit ? c.upgradeOf(unitName(card.unit, 1)) : copy.twilight.cards.kind[card.type]
  return (
    <Stack direction="row" component="span" sx={{ alignItems: 'center', gap: 0.75, fontSize: 13, color: 'text.secondary' }}>
      {dot && <Dot colour={dot} />}
      {label}
    </Stack>
  )
}

function Everyone({ game, recorder }: { game: Game; recorder: Recorder }) {
  const open = useOpen()
  const me = myPlayer(game)
  return (
    <Box sx={grid}>
      {game.players.map((player) => (
        <Box component="section" key={player.id} aria-label={player.name} sx={{ ...boxed, ...(player.id === me?.id ? { borderColor: gold } : {}) }}>
          <Heading game={game} player={player} />
          <Box sx={{ mt: 0.5 }}>
            {sorted(game.play!.held[player.id] ?? []).map(({ id, card }) => (
              <Stack key={id} direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1, borderTop: 1, borderColor: 'divider' }}>
                <CardInfo card={id} expansionIds={game.expansionIds} />
                {card && <Short card={card} />}
              </Stack>
            ))}
          </Box>
          <Button size="small" aria-label={c.addFor(player.name)} disabled={recorder.blocked} onClick={() => open({ kind: 'addCard', playerId: player.id })} sx={{ mt: 0.5, ml: -0.75 }}>{c.add}</Button>
        </Box>
      ))}
    </Box>
  )
}

function UnitCard({ kind, unit }: { kind: string; unit: Parameters<typeof unitStats>[0] & { name: string; text: string } }) {
  return (
    <Stack component="section" aria-label={unit.name} sx={{ ...boxed, gap: 0.75 }}>
      <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700 }}>{unit.name}</Typography>
      <Typography variant="body2" color="textSecondary">{[kind, unitStats(unit)].join(copy.symbols.separator)}</Typography>
      <Typography variant="body2">{unit.text}</Typography>
    </Stack>
  )
}

function One({ game, player, recorder }: { game: Game; player: GamePlayer; recorder: Recorder }) {
  const open = useOpen()
  const origin = useOrigin()
  const cards = sorted(game.play!.held[player.id] ?? [])
  const king = kingById.get(player.result?.kingId ?? '')
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1.5, justifyContent: 'space-between' }}>
        <Heading game={game} player={player} big />
        <Button variant="contained" aria-label={c.addFor(player.name)} disabled={recorder.blocked} onClick={() => open({ kind: 'addCard', playerId: player.id })}>{c.add}</Button>
      </Stack>
      {cards.length === 0 && <Typography color="textSecondary">{c.none}</Typography>}
      <Box sx={grid}>
        {cards.map(({ id, card }) => {
          const { dot, text } = card ? cardLine(card, origin) : { dot: null, text: '' }
          return (
            <Stack key={id} component="section" aria-label={card?.name ?? id} sx={{ ...boxed, gap: 0.75 }}>
              <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700 }}>{card?.name ?? id}</Typography>
              {card && (
                <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: '2px 7px', fontSize: 13, color: 'text.secondary' }}>
                  {dot && <Dot colour={dot} />}
                  {text}
                </Stack>
              )}
              <Box sx={{ flexGrow: 1 }}><CardText card={id} expansionIds={game.expansionIds} /></Box>
              <Button size="small" aria-label={c.removeFor(card?.name ?? id)} disabled={recorder.blocked} onClick={() => recorder.send({ kind: 'loseCard', card: id, playerId: player.id })} sx={{ alignSelf: 'flex-start', ml: -0.75 }}>{c.remove}</Button>
            </Stack>
          )
        })}
        {king && <UnitCard kind={c.flagship} unit={king.flagship} />}
        {king && game.expansionIds.includes('pok') && <UnitCard kind={c.mech} unit={king.mech} />}
      </Box>
    </Stack>
  )
}

export function CardsTab({ game, recorder }: { game: Game; recorder: Recorder }) {
  const [who, setWho] = useState<string | null>(null)
  const player = game.players.find((p) => p.id === who)
  return (
    <Stack spacing={2}>
      <Typography color="textSecondary">{c.help}</Typography>
      <UndoLatest game={game} recorder={recorder} />
      <Box role="group" aria-label={c.group} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        <Button variant={player ? 'outlined' : 'contained'} aria-pressed={!player} onClick={() => setWho(null)}>{c.all}</Button>
        {game.players.map((each) => (
          <Button key={each.id} variant={each.id === who ? 'contained' : 'outlined'} aria-pressed={each.id === who} onClick={() => setWho(each.id)} startIcon={<PlayerIcon player={each} size={22} spaced={false} />}>{each.name}</Button>
        ))}
      </Box>
      {player ? <One game={game} player={player} recorder={recorder} /> : <Everyone game={game} recorder={recorder} />}
    </Stack>
  )
}
