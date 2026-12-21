import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material'
import { useId, useMemo, useState } from 'react'
import { expansionsIn } from '../../worker/draft/map.ts'
import type { LayoutChoice } from '../../worker/draft/model.ts'
import { answer, api } from '../api.ts'
import { copy } from '../copy.ts'
import { useBusy } from '../live/busy.ts'
import { layoutError } from '../pages/gameForm.ts'
import { LayoutSection } from '../pages/LayoutSection.tsx'
import { type Game, systemModeOf } from './model.ts'
import { useChange } from './useChange.ts'

const words = copy.game.map

export function ChooseLayout({ game, onClose }: { game: Game; onClose: () => void }) {
  const id = useId()
  const change = useChange(game.id)
  const [layout, setLayout] = useState<LayoutChoice>({ slug: null, link: null })
  useBusy(layout.slug !== null || layout.link !== null)
  const { expansionIds } = game
  const expansions = useMemo(() => expansionsIn({ expansionIds }), [expansionIds])
  const error = layoutError({ ...game, layout })
  const save = () => change.mutate(() => answer(api.games[':gameId'].map.$put({ param: { gameId: game.id }, json: layout })), { onSuccess: onClose })
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md" aria-labelledby={id}>
      <DialogTitle id={id}>{words.chooseLayout}</DialogTitle>
      <DialogContent>
        <Typography sx={{ mb: 2 }}>{words.chooseLayoutHelp}</Typography>
        <LayoutSection players={game.players.length} expansions={expansions} layout={layout} onChange={setLayout} full={systemModeOf(game) === 'organiser'} error={error} />
        {change.error && <Alert severity="error" sx={{ mt: 2 }}>{change.error.message}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{copy.game.cancel}</Button>
        <Button variant="contained" disabled={!!error || change.isPending} onClick={save}>{words.saveLayout}</Button>
      </DialogActions>
    </Dialog>
  )
}
