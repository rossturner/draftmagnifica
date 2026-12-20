import { Alert, Box, Button, Stack, Typography } from '@mui/material'
import { useState } from 'react'
import { strategyCardName } from '../../worker/play/cards.ts'
import type { PlayView } from '../../worker/play/view.ts'
import { copy } from '../copy.ts'
import { bySeat, canChoose, cardsChosen, type Game, playerName } from '../game/model.ts'
import { PlayerIcon, PlayerName } from '../game/PlayerName.tsx'
import { useBusy } from '../live/busy.ts'
import { cinzel, chosenTile, gold } from '../theme.ts'
import { Panel } from './Panel.tsx'
import { useOpen } from './open.ts'
import { PlayerChoice } from './PlayerPicker.tsx'
import type { Recorder } from './useRecord.ts'

const s = copy.play.strategy

export function StrategyPanel({ game, recorder }: { game: Game; recorder: Recorder }) {
  const play = game.play!
  const [picked, setPicked] = useState<{ id: string; count: number } | null>(null)
  const open = useOpen()
  const chose = cardsChosen(game)
  const took = !!picked && chose(picked.id) > picked.count
  if (took) setPicked(null)
  const fell = !!picked && !took && !canChoose(game, picked.id)
  const chooser = picked && !took && !fell ? picked.id : play.chooser
  useBusy(!!picked && !took && !fell && picked.id !== play.chooser)
  const chooserPlayer = game.players.find((p) => p.id === chooser)
  const seated = bySeat(game.players)
  const speakerAt = Math.max(0, seated.findIndex((p) => p.id === play.speaker))
  const order = [...seated.slice(speakerAt), ...seated.slice(0, speakerAt)]
  const choose = (card: string) => {
    if (!chooser) return
    recorder.send({ kind: 'choose', card, chooser }, { onDone: () => setPicked(null) })
  }
  const select = (card: PlayView['cards'][number]) => {
    if (card.holder) return recorder.send({ kind: 'giveBack', card: card.id })
    if (!chooser) return undefined
    if (play.receiverNeeded) return open({ kind: 'receiver', card: card.id, chooser })
    return choose(card.id)
  }
  return (
    <Panel title={s.title} now>
      {fell && <Alert severity="info" onClose={() => setPicked(null)} sx={{ mb: 2 }}>{s.chooserGone(playerName(game, picked!.id))}</Alert>}
      {chooserPlayer ? (
        <>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 1.5 }}>
            <PlayerIcon player={chooserPlayer} size={44} spaced={false} />
            <Box>
              <Typography sx={{ fontFamily: cinzel, fontWeight: 600, fontSize: '1.4rem', lineHeight: 1.15 }}>{chooserPlayer.name}</Typography>
              <Typography color="textSecondary">{s.choosing}</Typography>
            </Box>
          </Stack>
          <Stack direction="row" role="group" aria-label={s.chooserLabel} useFlexGap sx={{ flexWrap: 'wrap', gap: 0.25, mb: 2 }}>
            {order.map((p) => (
              <PlayerChoice key={p.id} player={p} pressed={p.id === chooser} dim={!canChoose(game, p.id)} disabled={!canChoose(game, p.id)} onClick={() => setPicked({ id: p.id, count: chose(p.id) })} />
            ))}
          </Stack>
        </>
      ) : (
        <Typography color="textSecondary" sx={{ mb: 2 }}>{s.allChosen}</Typography>
      )}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 1, mb: 2 }}>
        {play.cards.map((card) => (
          <Button
            key={card.id}
            variant="outlined"
            color="inherit"
            onClick={() => select(card)}
            disabled={recorder.blocked}
            sx={{ justifyContent: 'flex-start', textAlign: 'left', gap: 1, minHeight: 64, px: 1, textTransform: 'none', borderColor: card.holder ? 'rgba(226,180,90,0.35)' : 'divider', bgcolor: card.holder ? chosenTile : 'transparent' }}
          >
            <Typography component="span" sx={{ fontFamily: cinzel, fontWeight: 700, fontSize: '1.1rem', color: gold, width: 18, textAlign: 'center', flexShrink: 0 }}>{card.number}</Typography>
            <Box component="span" sx={{ minWidth: 0 }}>
              <Typography component="span" sx={{ display: 'block', fontWeight: 600, lineHeight: 1.2 }}>{strategyCardName[card.id]}</Typography>
              {card.holder ? (
                <Typography component="span" variant="body2" color="textSecondary" sx={{ display: 'block' }}><PlayerName game={game} playerId={card.holder} /></Typography>
              ) : card.goods > 0 ? (
                <Typography component="span" variant="body2" sx={{ display: 'block', color: 'info.light', fontWeight: 600 }}>{s.goods(card.goods)}</Typography>
              ) : null}
            </Box>
          </Button>
        ))}
      </Box>
      <Button fullWidth variant="contained" size="large" disabled={!!play.chooser || recorder.blocked} onClick={() => recorder.send({ kind: 'next', counter: play.counter })}>{s.start}</Button>
    </Panel>
  )
}
