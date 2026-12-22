import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography, useMediaQuery, useTheme } from '@mui/material'
import { useId, useState } from 'react'
import { copy } from '../copy.ts'
import { About } from '../game/About.tsx'
import { BansList } from '../game/BanRank.tsx'
import { EditDetails } from '../game/Header.tsx'
import { Manage } from '../game/Manage.tsx'
import { bansShown, type Game, inTwilight } from '../game/model.ts'
import { PlayersCard } from '../game/PlayersCard.tsx'
import { AssignedList } from '../game/Results.tsx'
import { useChange } from '../game/useChange.ts'
import { useBusy } from '../live/busy.ts'

const p = copy.play

function Note({ game }: { game: Game }) {
  const change = useChange(game.id)
  const [editing, setEditing] = useState(false)
  useBusy(editing)
  if (!game.note && !game.isOrganiser) return null
  return (
    <Box>
      <Typography variant="h6" component="h3" gutterBottom>{game.note ? p.note : copy.game.editTitle}</Typography>
      {game.note && <Typography sx={{ whiteSpace: 'pre-line' }}>{game.note}</Typography>}
      {game.isOrganiser && (
        <Button size="small" onClick={() => { change.reset(); setEditing(true) }} sx={{ mt: 1, ml: -1 }}>{copy.game.edit}</Button>
      )}
      {editing && <EditDetails game={game} change={change} onClose={() => setEditing(false)} />}
    </Box>
  )
}

function SharedScreen({ game }: { game: Game }) {
  const [copied, setCopied] = useState<boolean | null>(null)
  const path = `/game/${game.id}/screen`
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }
  return (
    <Box component="section" aria-label={p.screen.title}>
      <Typography variant="h6" component="h3" gutterBottom>{p.screen.title}</Typography>
      <Typography color="textSecondary" sx={{ mb: 1.5 }}>{p.screen.help}</Typography>
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
        <Button variant="outlined" href={path} target="_blank" rel="noopener">{p.screen.open}</Button>
        <Button onClick={() => void copyLink()}>{copied ? p.screen.copied : p.screen.copy}</Button>
      </Stack>
      {copied === false && <Alert severity="warning" sx={{ mt: 1 }}>{p.screen.notCopied}</Alert>}
    </Box>
  )
}

export function GameDetails({ game, intro, onClose }: { game: Game; intro?: string; onClose: () => void }) {
  const id = useId()
  const phone = useMediaQuery(useTheme().breakpoints.down('md'), { noSsr: true })
  const playersChange = useChange(game.id)
  const manageChange = useChange(game.id)
  return (
    <Dialog open onClose={onClose} aria-labelledby={id} fullScreen={phone} fullWidth maxWidth="md">
      <DialogTitle id={id}>{p.details}</DialogTitle>
      <DialogContent>
        <Stack spacing={3}>
          {intro && <Typography>{intro}</Typography>}
          <Note game={game} />
          <SharedScreen game={game} />
          {game.isOrganiser && <Manage game={game} change={manageChange} />}
          {game.isOrganiser && <PlayersCard game={game} change={playersChange} />}
          {game.play && (
            <Box>
              <Typography variant="h6" component="h3" gutterBottom>{inTwilight(game) ? p.kings : p.assigned}</Typography>
              <AssignedList game={game} />
            </Box>
          )}
          {bansShown(game) && (
            <Box>
              <Typography variant="h6" component="h3" gutterBottom>{p.bans}</Typography>
              <BansList game={game} />
            </Box>
          )}
          <About game={game} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{p.close}</Button>
      </DialogActions>
    </Dialog>
  )
}
