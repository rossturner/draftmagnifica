import { Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material'
import { type ReactNode, useId, useState } from 'react'
import { tileById } from '../../worker/map/tiles.ts'
import { usualWeights } from '../../worker/map/value.ts'
import type { Style } from '../../worker/milty/styles.ts'
import { optimal, sliceReport, sliceValue } from '../../worker/milty/value.ts'
import { copy } from '../copy.ts'
import type { Game } from '../game/model.ts'
import { SPEND } from '../map/overlay.ts'
import { SeatsTable } from '../map/SeatsTable.tsx'
import { sliceLetter } from './miltyModel.ts'
import { SlicePicture } from './SlicePicture.tsx'

const words = copy.milty

function featuresOf(tiles: readonly string[]): string[] {
  return tiles.flatMap((id) => {
    const tile = tileById.get(id)
    if (!tile) return []
    return [
      ...tile.worm.map(words.features.wormhole),
      ...tile.planets.flatMap((p) => [...p.tech.map(words.features.tech), ...(p.leg ? [words.features.legendary] : [])]),
      ...tile.anom.map(words.features.anomaly),
    ]
  })
}

function Badge({ colour, label, amount }: { colour?: string; label: string; amount: number }) {
  return <Chip size="small" variant="outlined" label={`${label} ${amount}`} sx={colour ? { borderColor: colour, color: colour } : undefined} />
}

function ValueDialog({ tiles, style, letter, onClose }: { tiles: readonly string[]; style: Style; letter: string; onClose: () => void }) {
  const title = useId()
  return (
    <Dialog open onClose={onClose} aria-labelledby={title} fullWidth maxWidth="lg">
      <DialogTitle id={title}>{words.valueOf(letter)}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>{words.valueHelp}</Typography>
        <SeatsTable reports={[sliceReport(tiles, style)]} weights={usualWeights} chosen={null} seats={[{ name: words.slice(letter), colour: SPEND.res }]} explained={false} heading={words.slicePart} onEdit={null} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{words.check.close}</Button>
      </DialogActions>
    </Dialog>
  )
}

export function SliceCard({ game, index, action, onSystem }: { game: Game; index: number; action?: ReactNode; onSystem: (tile: string) => void }) {
  const [open, setOpen] = useState(false)
  const heading = useId()
  const { slices, style } = game.milty!
  const tiles = slices[index]!
  const letter = sliceLetter(index)
  const value = sliceValue(tiles, style)
  const best = Math.max(...slices.map((s) => sliceValue(s, style)))
  const spend = optimal(tiles)
  return (
    <Card component="section" aria-labelledby={heading} variant="outlined">
      <CardContent>
        <Stack spacing={1.5}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
            <Typography id={heading} variant="h6" component="h3">{words.slice(letter)}</Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {value === best && <Chip size="small" color="primary" label={words.highest} />}
              <Button size="small" variant="outlined" aria-label={words.valueButton(letter, value.toFixed(1))} onClick={() => setOpen(true)}>
                {value.toFixed(1)}
              </Button>
            </Box>
          </Box>
          <SlicePicture tiles={tiles} style={style} width={300} onSystem={onSystem} />
          <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75 }}>
            <Typography variant="body2" color="textSecondary">{words.optimal}</Typography>
            <Badge colour={SPEND.res} label={words.resources} amount={spend.resources} />
            <Badge colour={SPEND.inf} label={words.influence} amount={spend.influence} />
            <Badge label={words.flex} amount={spend.flex} />
          </Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
            {featuresOf(tiles).map((label, i) => <Chip key={i} size="small" label={label} />)}
          </Box>
          {action}
        </Stack>
      </CardContent>
      {open && <ValueDialog tiles={tiles} style={style} letter={letter} onClose={() => setOpen(false)} />}
    </Card>
  )
}
