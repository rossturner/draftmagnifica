import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, List, ListItem, ListItemButton, Menu, MenuItem, Typography } from '@mui/material'
import { useState } from 'react'
import { lawById } from '../../worker/play/cards.ts'
import { copy } from '../copy.ts'
import type { Game } from '../game/model.ts'
import { PlayerName } from '../game/PlayerName.tsx'
import { useBusy } from '../live/busy.ts'
import { lawName } from './historyText.ts'
import { useOpen } from './open.ts'
import { Panel } from './Panel.tsx'
import type { Recorder } from './useRecord.ts'

const l = copy.play.laws

export function LawsPanel({ game, recorder }: { game: Game; recorder: Recorder }) {
  const play = game.play!
  const [menu, setMenu] = useState<{ anchor: HTMLElement; id: string } | null>(null)
  const [reading, setReading] = useState<string | null>(null)
  const open = useOpen()
  useBusy(!!menu)
  const close = (then?: () => void) => {
    then?.()
    setMenu(null)
  }
  return (
    <Panel title={l.title}>
      {play.laws.length === 0 ? (
        <Typography color="textSecondary">{l.none}</Typography>
      ) : (
        <List disablePadding>
          {play.laws.map((law) => (
            <ListItem
              key={law.id}
              divider
              disableGutters
              secondaryAction={
                <Button disabled={recorder.blocked} aria-label={l.menu(lawName(law.id))} aria-haspopup="menu" onClick={(event) => setMenu({ anchor: event.currentTarget, id: law.id })}>
                  {l.change}
                </Button>
              }
            >
              <ListItemButton onClick={() => setReading(law.id)} sx={{ pl: 0, pr: 11 }}>
                <Box>
                  <Typography sx={{ fontWeight: 600 }}>{lawName(law.id)}</Typography>
                  {law.holder && <Typography variant="body2" color="textSecondary"><PlayerName game={game} playerId={law.holder} /></Typography>}
                </Box>
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      )}
      <Button fullWidth variant="outlined" sx={{ mt: 2 }} disabled={recorder.blocked} onClick={() => open({ kind: 'law' })}>{copy.play.agenda.addLaw}</Button>
      <Menu anchorEl={menu?.anchor} open={!!menu} onClose={() => setMenu(null)}>
        <MenuItem onClick={() => close(() => recorder.send({ kind: 'discard', law: menu!.id }))}>{l.discard}</MenuItem>
        <MenuItem onClick={() => close(() => recorder.send({ kind: 'removeLaw', law: menu!.id }))}>{l.remove}</MenuItem>
        {menu && lawById.get(menu.id)?.elects && <MenuItem onClick={() => close(() => open({ kind: 'moveLaw', law: menu.id }))}>{l.move}</MenuItem>}
      </Menu>
      {reading && (
        <Dialog open onClose={() => setReading(null)} aria-labelledby="law-text-title" fullWidth maxWidth="sm">
          <DialogTitle id="law-text-title">{lawName(reading)}</DialogTitle>
          <DialogContent>
            <Typography sx={{ whiteSpace: 'pre-line' }}>{lawById.get(reading)?.text}</Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setReading(null)}>{copy.play.close}</Button>
          </DialogActions>
        </Dialog>
      )}
    </Panel>
  )
}
