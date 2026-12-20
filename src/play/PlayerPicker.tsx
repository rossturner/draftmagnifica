import { Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, List, ListItemButton, Typography } from '@mui/material'
import { useId } from 'react'
import { copy } from '../copy.ts'
import { bySeat, type Game, type GamePlayer } from '../game/model.ts'
import { PlayerIcon } from '../game/PlayerName.tsx'
import { useBusy } from '../live/busy.ts'
import { gold, navy } from '../theme.ts'

export function PlayerRow({ player }: { player: GamePlayer }) {
  return (
    <>
      <PlayerIcon player={player} size={28} />
      <Typography component="span" sx={{ fontWeight: 600, ml: 1 }}>{player.name}</Typography>
    </>
  )
}

export function PlayerPicker({ game, title, exclude = [], only, onPick, onClose }: { game: Game; title: string; exclude?: (string | null)[]; only?: string[]; onPick: (playerId: string) => void; onClose: () => void }) {
  useBusy(true)
  const id = useId()
  const players = bySeat(game.players).filter((p) => !exclude.includes(p.id) && (!only || only.includes(p.id)))
  return (
    <Dialog open onClose={onClose} aria-labelledby={id} fullWidth maxWidth="xs">
      <DialogTitle id={id}>{title}</DialogTitle>
      <DialogContent sx={{ px: 1 }}>
        <List disablePadding>
          {players.map((player) => (
            <ListItemButton key={player.id} onClick={() => onPick(player.id)} sx={{ minHeight: 52, borderRadius: 1 }}>
              <PlayerRow player={player} />
            </ListItemButton>
          ))}
        </List>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{copy.game.cancel}</Button>
      </DialogActions>
    </Dialog>
  )
}

export function PlayerChoice({ player, pressed, dim, count, label, disabled, onClick }: { player: GamePlayer; pressed: boolean; dim?: boolean; count?: number; label?: string; disabled?: boolean; onClick: () => void }) {
  return (
    <ButtonBase
      aria-pressed={pressed}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      sx={{ flexDirection: 'column', width: 50, py: 0.5, borderRadius: 1, gap: 0.5, opacity: pressed ? 1 : dim ? 0.3 : 0.5, '&:hover': { bgcolor: 'action.hover' } }}
    >
      <Box sx={{ position: 'relative', borderRadius: '50%', boxShadow: pressed ? `0 0 0 2px ${navy}, 0 0 0 4px ${gold}` : 'none', filter: pressed ? 'none' : 'grayscale(0.7)' }}>
        <PlayerIcon player={player} size={30} spaced={false} />
        {count !== undefined && count > 0 && (
          <Box component="span" sx={{ position: 'absolute', right: -6, bottom: -4, bgcolor: 'common.white', color: navy, fontSize: 12, fontWeight: 700, borderRadius: 99, minWidth: 19, lineHeight: '19px', textAlign: 'center' }}>{count}</Box>
        )}
      </Box>
      <Typography component="span" variant="caption" sx={{ lineHeight: 1.1, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: pressed ? 700 : 400 }}>{player.name}</Typography>
    </ButtonBase>
  )
}
