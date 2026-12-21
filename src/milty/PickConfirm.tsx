import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material'
import { useId, useState } from 'react'
import { copy } from '../copy.ts'
import { FactionIcon } from '../factions/FactionIcon.tsx'
import { shortName, useFactionName } from '../factions/names.ts'
import { type Game, playerName } from '../game/model.ts'
import { needs, type Pick, sliceLetter, usePickLabel } from './miltyModel.ts'
import { SlicePicture } from './SlicePicture.tsx'

const words = copy.milty

function thingOf(pick: Pick, factionName: (id: string) => string) {
  if (pick.kind === 'faction') return shortName(factionName(pick.factionId))
  return pick.kind === 'slice' ? words.confirm.slice(sliceLetter(pick.slice)) : words.confirm.seat(pick.seat + 1)
}

export function PickConfirm({ game, pick, playerId, onConfirm, onClose }: { game: Game; pick: Pick; playerId: string; onConfirm: () => void; onClose: () => void }) {
  const title = useId()
  const factionName = useFactionName()
  const label = usePickLabel()(pick)
  const forOther = playerId !== game.me?.playerId
  const name = playerName(game, playerId)
  const [still] = useState(() => needs(game, playerId).filter((kind) => kind !== pick.kind).map((kind) => words.kindNames[kind]))
  return (
    <Dialog open onClose={onClose} aria-labelledby={title} fullWidth maxWidth="xs">
      <DialogTitle id={title}>{words.confirm.title(thingOf(pick, factionName))}</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5}>
          {pick.kind === 'slice' && <SlicePicture tiles={game.milty!.slices[pick.slice]!} style={game.milty!.style} width={260} />}
          {pick.kind === 'faction' && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <FactionIcon factionId={pick.factionId} size={40} />
              <Typography sx={{ fontWeight: 600 }}>{shortName(factionName(pick.factionId))}</Typography>
            </Box>
          )}
          {pick.kind === 'seat' && <Typography sx={{ fontWeight: 600 }}>{words.seat(pick.seat + 1)}</Typography>}
          {pick.kind === 'seat' && pick.seat === 0 && <Typography color="primary" variant="body2" sx={{ fontWeight: 700 }}>{words.speaker}</Typography>}
          {forOther && <Typography>{words.confirm.for(name)}</Typography>}
          {still.length > 0 && <Typography>{forOther ? words.confirm.stillFor(name, still) : words.confirm.still(still)}</Typography>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{words.confirm.cancel}</Button>
        <Button
          variant="contained"
          onClick={() => {
            onConfirm()
            onClose()
          }}
        >
          {label}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
