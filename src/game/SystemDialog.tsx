import { Button, Dialog, DialogActions, DialogContent } from '@mui/material'
import { useId } from 'react'
import { tileById } from '../../worker/map/tiles.ts'
import { copy } from '../copy.ts'
import { systemsOn } from '../map/scene.ts'
import { SystemInfo } from '../map/SystemInfo.tsx'
import { type DrawnMap, recordOf } from './gameMap.ts'
import { type Game, playerIn } from './model.ts'
import { PlacedBy } from './PlacedBy.tsx'
import { PlayerName } from './PlayerName.tsx'

const words = copy.game.map

export function SystemDialog({ game, drawn, at, onClose }: { game: Game; drawn: DrawnMap; at: { key: string } | { tile: string }; onClose: () => void }) {
  const title = useId()
  const { find, partners, homeSeat } = systemsOn(drawn.map, drawn.saved.expansions)
  const key = 'key' in at ? at.key : null
  const tile = 'key' in at ? find(at.key) : tileById.get(at.tile)
  const seat = homeSeat(key)
  const owner = playerIn(game, seat)
  const record = key ? recordOf(game, key, tile?.id) : undefined
  return (
    <Dialog open onClose={onClose} aria-labelledby={title} fullWidth maxWidth="xs">
      <DialogContent>
        <SystemInfo named titleId={title} lines={false} tile={tile} partners={partners(key)} expansions={drawn.saved.expansions} seat={seat} player={owner && <PlayerName game={game} playerId={owner.id} />} record={record && <PlacedBy game={game} record={record} />} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{words.close}</Button>
      </DialogActions>
    </Dialog>
  )
}
