import { Box, Button, List, ListItem, ListItemButton, Menu, MenuItem, Typography } from '@mui/material'
import { useState } from 'react'
import { edictById } from '../../worker/play/cards.ts'
import { copy } from '../copy.ts'
import type { Game } from '../game/model.ts'
import { PlayerSentence } from '../game/PlayerName.tsx'
import { useBusy } from '../live/busy.ts'
import { CardTextDialog } from './CardTextDialog.tsx'
import { edictName } from './historyText.ts'
import { useOpen } from './open.ts'
import { Panel } from './Panel.tsx'
import type { Recorder } from './useRecord.ts'

const e = copy.play.edicts

export function EdictsPanel({ game, recorder }: { game: Game; recorder: Recorder }) {
  const play = game.play!
  const [menu, setMenu] = useState<{ anchor: HTMLElement; position: number; id: string } | null>(null)
  const [reading, setReading] = useState<string | null>(null)
  const open = useOpen()
  useBusy(!!menu)
  const listed = [...play.edicts].reverse()
  return (
    <Panel title={e.title}>
      {listed.length === 0 ? (
        <Typography color="textSecondary">{e.none}</Typography>
      ) : (
        <List disablePadding>
          {listed.map((edict) => (
            <ListItem
              key={edict.position}
              divider
              disableGutters
              secondaryAction={
                <Button disabled={recorder.blocked} aria-label={e.menu(edictName(edict.id))} aria-haspopup="menu" onClick={(event) => setMenu({ anchor: event.currentTarget, position: edict.position, id: edict.id })}>{e.change}</Button>
              }
            >
              <ListItemButton onClick={() => setReading(edict.id)} sx={{ pl: 0, pr: 11 }}>
                <Box>
                  <Typography sx={{ fontWeight: 600 }}>{edictName(edict.id)}</Typography>
                  <Typography variant="body2" color="textSecondary">{e.round(edict.round)}</Typography>
                  {edict.active && edict.playerId && <Typography variant="body2" sx={{ color: 'warning.light' }}><PlayerSentence say={e.censured} game={game} playerId={edict.playerId} /></Typography>}
                </Box>
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      )}
      <Button fullWidth variant="outlined" sx={{ mt: 2 }} disabled={recorder.blocked} onClick={() => open({ kind: 'edict' })}>{e.add}</Button>
      <Menu anchorEl={menu?.anchor} open={!!menu} onClose={() => setMenu(null)}>
        <MenuItem onClick={() => { const position = menu!.position; setMenu(null); recorder.send({ kind: 'removeEdict', position }) }}>{e.remove}</MenuItem>
      </Menu>
      {reading && <CardTextDialog title={edictName(reading)} text={edictById.get(reading)?.text} onClose={() => setReading(null)} />}
    </Panel>
  )
}
