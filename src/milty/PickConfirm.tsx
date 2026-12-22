import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material'
import { useId, useState } from 'react'
import { copy } from '../copy.ts'
import { kingById } from '../../worker/twilight/cards.ts'
import { FactionIcon } from '../factions/FactionIcon.tsx'
import { shortName, useFactionName } from '../factions/names.ts'
import { type Game, playerName } from '../game/model.ts'
import { KingIcon } from '../twilight/KingIcon.tsx'
import { PackCards } from '../twilight/Packs.tsx'
import { needs, type Pick, usePickLabel, usePickName } from './miltyModel.ts'
import { SlicePicture } from './SlicePicture.tsx'

const words = copy.milty

export function PickConfirm({ game, pick, playerId, onConfirm, onClose }: { game: Game; pick: Pick; playerId: string; onConfirm: () => void; onClose: () => void }) {
  const title = useId()
  const factionName = useFactionName()
  const nameOf = usePickName()
  const label = usePickLabel()(pick)
  const forOther = playerId !== game.me?.playerId
  const name = playerName(game, playerId)
  const [still] = useState(() => needs(game, playerId).filter((kind) => kind !== pick.kind).map((kind) => words.kindNames[kind]))
  return (
    <Dialog open onClose={onClose} aria-labelledby={title} fullWidth maxWidth="xs">
      <DialogTitle id={title}>{words.confirm.title(pick.kind === 'faction' ? String(nameOf(pick)) : words.confirm[pick.kind](nameOf(pick)))}</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5}>
          {pick.kind === 'slice' && <SlicePicture tiles={game.milty!.slices[pick.slice]!} style={game.milty!.style} width={260} />}
          {pick.kind === 'faction' && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <FactionIcon factionId={pick.factionId} size={40} />
              <Typography sx={{ fontWeight: 600 }}>{shortName(factionName(pick.factionId))}</Typography>
            </Box>
          )}
          {pick.kind === 'pack' && <PackCards cards={game.twilight!.packs[pick.pack]!} />}
          {pick.kind === 'king' && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <KingIcon kingId={pick.kingId} size={40} expansionIds={game.expansionIds} />
              <Typography sx={{ fontWeight: 600 }}>{kingById.get(pick.kingId)!.name}</Typography>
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
