import { Alert, Button, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { useState } from 'react'
import { pastedSearch, readLink, type Shared } from '../../worker/map/link.ts'
import { expansionsOf, needsSource, readMap, type Source } from '../../worker/map/strings.ts'
import { usualWeights } from '../../worker/map/value.ts'
import { copy } from '../copy.ts'

const words = copy.map.string
const fresh: Pick<Shared, 'name' | 'weights'> = { weights: usualWeights }

export function ImportMap({ kept = fresh, named = false, onOpen }: { kept?: Pick<Shared, 'name' | 'weights'>; named?: boolean; onOpen: (opened: Shared, unread: string[]) => void }) {
  const [text, setText] = useState('')
  const [source, setSource] = useState<Source | null>(null)
  const search = pastedSearch(text)
  const linked = search === null ? undefined : readLink(search)
  const asks = search === null && needsSource(text)
  const read = search === null && text.trim() && (!asks || source) ? readMap(text, source ?? 'lab') : undefined
  const open = () => {
    if (linked) onOpen({ ...linked, name: linked.name ?? kept.name }, [])
    else if (read) onOpen({ name: kept.name, weights: kept.weights, map: read.map, expansions: [...expansionsOf(read.map), ...(read.legendaryRex ? (['te'] as const) : [])] }, read.unread)
  }
  return (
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
      {read && read.unread.length > 0 && <Alert severity="warning">{named ? words.unreadParts : words.unread(read.unread)}</Alert>}
      {read && !read.buildable && <Alert severity="warning">{words.unbuildable}</Alert>}
      <Button variant="contained" disabled={!read && !linked} onClick={open} sx={{ alignSelf: 'start' }}>{words.open}</Button>
    </>
  )
}
