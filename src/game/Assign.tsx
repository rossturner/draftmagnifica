import { Alert, Box, Button, List, ListItem, MenuItem, TextField, Typography } from '@mui/material'
import { useState } from 'react'
import { copy } from '../copy.ts'
import { FactionIcon } from '../factions/FactionIcon.tsx'
import { shortName, useFactionName } from '../factions/names.ts'
import { useBusy } from '../live/busy.ts'
import { Confirm } from './dialogs.tsx'
import type { Game } from './model.ts'
import { useAssigning } from './useAssigning.ts'
import type { Change } from './useChange.ts'

const a = copy.game.assign

export function Assign({ game, change }: { game: Game; change: Change }) {
  const name = useFactionName()
  const [asking, setAsking] = useState(false)
  const { choices, refusals, choose, confirm, confirming } = useAssigning(game.id, change)
  useBusy(asking || choices.length > 0)
  const factionOf = (player: Game['players'][number]) => {
    const choice = choices.findLast((item) => item.playerId === player.id)
    return choice ? choice.factionId : (player.result?.factionId ?? null)
  }
  const takenFrom = (playerId: string) =>
    new Set([
      ...game.players.filter((other) => other.id !== playerId).map((other) => other.result?.factionId),
      ...choices.filter((item) => item.playerId !== playerId).map((item) => item.factionId),
    ])
  const sorted = [...game.factionIds].sort((x, y) => shortName(name(x)).localeCompare(shortName(name(y))))
  const missing = game.players.filter((player) => !factionOf(player)).length
  return (
    <Box>
      <Typography sx={{ mb: 2 }}>{a.organiser}</Typography>
      {refusals.map((message) => (
        <Alert key={message} severity="error" sx={{ mb: 2 }}>
          {message}
        </Alert>
      ))}
      <List disablePadding>
        {game.players.map((player) => {
          const factionId = factionOf(player)
          const taken = takenFrom(player.id)
          const confirmed = !!player.result?.colourId
          return (
            <ListItem key={player.id} disableGutters divider sx={{ gap: 1.5 }}>
              <Typography sx={{ width: { xs: 96, sm: 160 }, flexShrink: 0, fontWeight: 700, overflowWrap: 'anywhere' }}>{player.name}</Typography>
              <Box sx={{ width: 28, height: 28, flexShrink: 0 }}>{factionId && <FactionIcon factionId={factionId} />}</Box>
              {confirmed ? (
                <Box>
                  <Typography sx={{ fontWeight: 600, lineHeight: 1.2 }}>{shortName(name(factionId!))}</Typography>
                  <Typography variant="caption" color="textSecondary">
                    {a.confirmed}
                  </Typography>
                </Box>
              ) : (
                <TextField
                  select
                  size="small"
                  fullWidth
                  label={a.factionFor(player.name)}
                  disabled={confirming}
                  value={factionId ?? ''}
                  onChange={(event) => void choose({ playerId: player.id, factionId: event.target.value || null })}
                >
                  <MenuItem value="">{a.none}</MenuItem>
                  {sorted
                    .filter((id) => id === factionId || !taken.has(id))
                    .map((id) => (
                      <MenuItem key={id} value={id}>
                        {shortName(name(id))}
                      </MenuItem>
                    ))}
                </TextField>
              )}
            </ListItem>
          )
        })}
      </List>
      <Typography sx={{ mt: 2, mb: 1.5 }}>{missing === 0 ? a.ready : a.remaining(missing)}</Typography>
      <Button variant="contained" disabled={missing > 0 || choices.length > 0 || confirming} onClick={() => setAsking(true)}>
        {a.confirm}
      </Button>
      {asking && (
        <Confirm
          title={a.confirmTitle}
          body={[a.confirmBody(game.systemMode === 'players')]}
          confirm={a.confirm}
          onClose={() => setAsking(false)}
          onConfirm={confirm}
        />
      )}
    </Box>
  )
}
