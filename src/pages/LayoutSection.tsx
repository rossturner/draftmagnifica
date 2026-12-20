import { Alert, Box, Button, Card, CardActionArea, Dialog, DialogActions, DialogContent, DialogTitle, FormHelperText, Stack, Typography } from '@mui/material'
import { useId, useMemo, useState } from 'react'
import type { LayoutChoice } from '../../worker/draft/model.ts'
import { readLink, usualOptions, writeSaved } from '../../worker/map/link.ts'
import type { Space } from '../../worker/map/spaces.ts'
import type { Expansion } from '../../worker/map/tiles.ts'
import { type Choice, ChoiceCards } from '../components/ChoiceCards.tsx'
import { Failed, LoadingCards } from '../components/Loading.tsx'
import { copy } from '../copy.ts'
import { BoardThumb } from '../map/BoardThumb.tsx'
import { ImportMap } from '../map/ImportMap.tsx'
import { LayoutFacts } from '../map/LayoutFacts.tsx'
import { MapSummary } from '../map/MapSummary.tsx'
import { countOutside } from '../map/scene.ts'
import { useMaps } from '../queries.ts'
import { chosenLayout } from './gameForm.ts'

const words = copy.form.layout
const OWN = 'own'

type Chooser = { onChoose: (link: string) => void; onClose: () => void }

function SavedMaps({ full, onChoose, onClose }: Chooser & { full: boolean }) {
  const id = useId()
  const maps = useMaps(true)
  const readable = (maps.data?.maps ?? []).flatMap(({ id, link }) => {
    const shared = readLink(link)
    return shared ? [{ id, link, ...shared }] : []
  })
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md" aria-labelledby={id}>
      <DialogTitle id={id}>{copy.maps.title}</DialogTitle>
      <DialogContent>
        {!maps.data ? (
          maps.error ? <Failed error={maps.error} retry={() => maps.refetch()} /> : <LoadingCards />
        ) : readable.length === 0 ? (
          <Typography>{copy.maps.none}</Typography>
        ) : (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 2 }}>
            {readable.map(({ id, link, map, name }) => (
              <Card key={id}>
                <CardActionArea onClick={() => onChoose(link)} sx={{ height: '100%' }}>
                  <MapSummary map={map} name={name} layoutOnly={!full} heading="h3" />
                </CardActionArea>
              </Card>
            ))}
          </Box>
        )}
      </DialogContent>
      <DialogActions><Button onClick={onClose}>{copy.form.cancel}</Button></DialogActions>
    </Dialog>
  )
}

function ImportDialog({ onChoose, onClose }: Chooser) {
  const id = useId()
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby={id}>
      <DialogTitle id={id}>{words.import}</DialogTitle>
      <DialogContent>
        <Stack sx={{ gap: 1.5, pt: 1 }}>
          <ImportMap named onOpen={(opened) => onChoose(writeSaved({ ...opened, locked: [], options: usualOptions(opened.map) }))} />
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>{copy.form.cancel}</Button></DialogActions>
    </Dialog>
  )
}

const choiceOf = (value: string, title: string, spaces: Space[], tiles: Record<string, string> = {}): Choice<string> => ({
  value, title, text: <LayoutFacts spaces={spaces} />, art: <BoardThumb spaces={spaces} tiles={tiles} />,
})

export function LayoutSection({ players, expansions, layout, onChange, full, moved = false, error }: {
  players: number
  expansions: readonly Expansion[]
  layout: LayoutChoice
  onChange: (layout: LayoutChoice) => void
  full: boolean
  moved?: boolean
  error?: string | undefined
}) {
  const [dialog, setDialog] = useState<'saved' | 'import' | null>(null)
  const { own, listed, board, spaces, tiles, homes, fits } = useMemo(() => chosenLayout(layout, players, expansions), [layout, players, expansions])
  const shown = { spaces, tiles: full ? tiles : {} }
  const outside = countOutside(shown, expansions)
  const choose = (next: LayoutChoice) => {
    onChange(next)
    setDialog(null)
  }
  const choices = [
    ...(own ? [choiceOf(OWN, Object.keys(shown.tiles).length ? words.fullMap : words.changed, spaces, shown.tiles)] : []),
    ...listed.map((site) => choiceOf(site.slug, copy.boards.names[site.slug]!, site.spaces)),
  ]
  const chooseOwn = (link: string) => choose({ slug: null, link })
  return (
    <>
      {choices.length > 0 && (
        <ChoiceCards label={words.label} value={own ? OWN : board!.slug} onChange={(slug) => choose({ slug, link: null })} choices={choices} />
      )}
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, mt: choices.length > 0 ? 2 : 0 }}>
        <Button variant="outlined" onClick={() => setDialog('saved')}>{words.chooseSaved}</Button>
        <Button variant="outlined" onClick={() => setDialog('import')}>{words.import}</Button>
      </Stack>
      {error && <FormHelperText error>{error}</FormHelperText>}
      <Stack spacing={1.5} sx={{ mt: 1.5 }}>
        {moved && <Alert severity="info">{words.moved(players)}</Alert>}
        {own && !fits && <Alert severity="warning">{copy.game.map.unfit(homes, players)}</Alert>}
        {outside.systems + outside.lanes > 0 && <Alert severity="warning">{copy.game.map.outside(outside.systems, outside.lanes)}</Alert>}
      </Stack>
      {dialog === 'saved' && <SavedMaps full={full} onChoose={chooseOwn} onClose={() => setDialog(null)} />}
      {dialog === 'import' && <ImportDialog onChoose={chooseOwn} onClose={() => setDialog(null)} />}
    </>
  )
}
