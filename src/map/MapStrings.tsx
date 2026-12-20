import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { useState } from 'react'
import { exportMap, expansionsOf, type Form, needsSource, readMap, type Source } from '../../worker/map/strings.ts'
import { spaceKey } from '../../worker/map/spaces.ts'
import { copy } from '../copy.ts'
import { asides, tileFinder } from './scene.ts'
import { pastedSearch, readLink, type Shared } from '../../worker/map/link.ts'

const words = copy.map.string
const forms: Form[] = ['lab', 'tabletop', 'async']

export function MapStrings({ shared, onOpen, onClose }: { shared: Shared; onOpen: ((opened: Shared, unread: string[]) => void) | null; onClose: () => void }) {
  const [text, setText] = useState('')
  const [source, setSource] = useState<Source | null>(null)
  const [copied, setCopied] = useState<Form | null>(null)
  const [refused, setRefused] = useState(false)
  const search = pastedSearch(text)
  const linked = search === null ? undefined : readLink(search)
  const asks = search === null && needsSource(text)
  const read = search === null && text.trim() && (!asks || source) ? readMap(text, source ?? 'lab') : undefined
  const open = () => {
    if (linked) onOpen?.({ ...linked, name: linked.name ?? shared.name }, [])
    else if (read) onOpen?.({ ...shared, map: read.map, expansions: [...expansionsOf(read.map), ...(read.legendaryRex ? (['te'] as const) : [])] }, read.unread)
  }
  const find = tileFinder(shared.map, shared.expansions)
  const numbers = [...new Set([...shared.map.spaces.map((s) => find(spaceKey(s))?.id), ...asides(shared.map).map((a) => a.tile)])]
    .filter((id) => id !== undefined)
    .sort((a, b) => parseInt(a) - parseInt(b))
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="map-strings">
      <DialogTitle id="map-strings">{words.title}</DialogTitle>
      <DialogContent>
        <Stack sx={{ gap: 1.5, pt: 1 }}>
          {onOpen && (
            <>
              <TextField multiline minRows={3} label={words.paste} helperText={words.pasteHelp} value={text} onChange={(event) => setText(event.target.value)} />
              {asks && (
                <>
                  <Typography variant="body2" id="map-source">{words.source}</Typography>
                  <ToggleButtonGroup exclusive size="small" aria-labelledby="map-source" value={source} onChange={(_, next: Source | null) => next && setSource(next)}>
                    <ToggleButton value="lab">{words.lab}</ToggleButton>
                    <ToggleButton value="milty">{words.milty}</ToggleButton>
                  </ToggleButtonGroup>
                </>
              )}
              {(read === null || linked === null) && <Alert severity="error">{words.bad}</Alert>}
              {read && read.unread.length > 0 && <Alert severity="warning">{words.unread(read.unread)}</Alert>}
              {read && !read.buildable && <Alert severity="warning">{words.unbuildable}</Alert>}
              <Button variant="contained" disabled={!read && !linked} onClick={open} sx={{ alignSelf: 'start' }}>{words.open}</Button>
            </>
          )}
          <Typography variant="h6" component="h3">{words.export}</Typography>
          {forms.map((form) => {
            const made = exportMap(shared.map, form, shared.expansions.includes('te'))
            return (
              <Stack key={form} direction="row" sx={{ gap: 1, alignItems: 'center' }}>
                <TextField size="small" fullWidth label={words.form[form]} value={'text' in made ? made.text : ''} helperText={'blocked' in made ? words.blocked[made.blocked] : undefined} slotProps={{ htmlInput: { readOnly: true }, inputLabel: { shrink: true } }} />
                <Button aria-label={copied === form ? words.copied(words.form[form]) : words.copy(words.form[form])} disabled={!('text' in made)} onClick={() => 'text' in made && void navigator.clipboard.writeText(made.text).then(() => { setRefused(false); setCopied(form) }, () => { setCopied(null); setRefused(true) })}>
                  {copied === form ? copy.map.copied : copy.symbols.copy}
                </Button>
              </Stack>
            )
          })}
          {refused && <Alert severity="info">{words.notCopied}</Alert>}
          <Typography variant="h6" component="h3">{words.tiles}</Typography>
          <Typography variant="body2" color="text.secondary">{words.tilesHelp}</Typography>
          <Typography>{numbers.join(', ')}</Typography>
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>{words.close}</Button></DialogActions>
    </Dialog>
  )
}
