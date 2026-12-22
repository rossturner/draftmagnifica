import { Box, Button, FormControlLabel, Radio, RadioGroup, Stack, Typography } from '@mui/material'
import { edictById } from '../../worker/play/cards.ts'
import { edicts } from '../../worker/twilight/cards-data.ts'
import { copy } from '../copy.ts'
import type { Game } from '../game/model.ts'
import { PlayerIcon } from '../game/PlayerName.tsx'
import { cinzel, chosenTile } from '../theme.ts'
import { resolvedNow } from './historyText.ts'
import { Panel } from './Panel.tsx'
import { useOpen } from './open.ts'
import type { Recorder } from './useRecord.ts'

const b = copy.play.benediction

export function BenedictionPanel({ game, recorder }: { game: Game; recorder: Recorder }) {
  const play = game.play!
  const open = useOpen()
  const tyrant = game.players.find((p) => p.id === play.tyrant)
  const resolved = resolvedNow(game)
  const pick = (id: string) => {
    if (id === 'censure') return open({ kind: 'censure', replaces: resolved?.position })
    return recorder.send({ kind: 'edict', edict: id, ...(resolved ? { replaces: resolved.position } : {}) })
  }
  return (
    <Panel title={b.title} now>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 1.5 }}>
        {tyrant && <PlayerIcon player={tyrant} size={44} spaced={false} />}
        <Box>
          <Typography variant="body2" color="textSecondary">{copy.play.tyrant}</Typography>
          <Typography sx={{ fontFamily: cinzel, fontWeight: 600, fontSize: '1.4rem', lineHeight: 1.15 }}>{tyrant?.name ?? copy.play.nobody}</Typography>
        </Box>
      </Stack>
      <Typography color="textSecondary" sx={{ mb: 1.5 }}>{b.help}</Typography>
      <RadioGroup aria-label={b.group} value={resolved?.id ?? ''} onChange={(_, id) => pick(id)} sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(auto-fill, minmax(260px, 1fr))' }, gap: 1 }}>
        {edicts.map((edict) => (
          <FormControlLabel
            key={edict.id}
            value={edict.id}
            disabled={recorder.blocked}
            control={<Radio />}
            label={
              <Box sx={{ py: 0.5 }}>
                <Typography sx={{ fontWeight: 700 }}>{edictById.get(edict.id)?.name}</Typography>
                <Typography variant="body2" color="textSecondary" sx={{ whiteSpace: 'pre-line' }}>{edict.text}</Typography>
              </Box>
            }
            sx={{ m: 0, alignItems: 'flex-start', border: 1, borderColor: resolved?.id === edict.id ? 'primary.main' : 'divider', borderRadius: 1, px: 1, py: 0.5, bgcolor: resolved?.id === edict.id ? chosenTile : 'transparent' }}
          />
        ))}
      </RadioGroup>
      <Button fullWidth variant="contained" size="large" sx={{ mt: 1.75 }} disabled={recorder.blocked} onClick={() => recorder.send({ kind: 'next', counter: play.counter })}>{copy.play.status.nextRound(play.round + 1)}</Button>
    </Panel>
  )
}
