import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack } from '@mui/material'
import type { Shared } from '../../worker/map/link.ts'
import { copy } from '../copy.ts'
import { ExportMap } from './ExportMap.tsx'
import { ImportMap } from './ImportMap.tsx'

const words = copy.map.string

export function MapStrings({ shared, onOpen, onClose }: { shared: Shared; onOpen: ((opened: Shared, unread: string[]) => void) | null; onClose: () => void }) {
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="map-strings">
      <DialogTitle id="map-strings">{words.title}</DialogTitle>
      <DialogContent>
        <Stack sx={{ gap: 1.5, pt: 1 }}>
          {onOpen && <ImportMap kept={shared} onOpen={onOpen} />}
          <ExportMap shared={shared} />
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>{words.close}</Button></DialogActions>
    </Dialog>
  )
}
