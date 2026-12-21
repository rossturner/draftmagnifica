import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormLabel, Stack, Typography } from '@mui/material'
import { WORTH_LIMIT } from '../../worker/map/link.ts'
import { usualWeights, type Weight } from '../../worker/map/value.ts'
import { copy } from '../copy.ts'
import { NumberField } from './NumberField.tsx'
import type { Working } from './useMapEditor.ts'

const words = copy.map.scoring
const pair = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, alignItems: 'start' }

const groups: [keyof typeof words.groups, Weight[]][] = [
  ['planets', ['res', 'inf', 'resLower', 'infLower', 'either', 'planet', 'tech', 'hopesEnd', 'industrex', 'emelpar', 'legendary', 'station']],
  ['systems', ['scar', 'nebulaNear', 'rift', 'asteroidNear', 'nova', 'wormhole']],
  ['route', ['distance', 'nebula', 'riftPath', 'asteroidPath', 'supernova']],
]

export function SeatScoring({ now, onChange, onClose }: { now: Working; onChange: (update: (now: Working) => Working) => void; onClose: () => void }) {
  const weigh = (name: Weight, worth: number) => onChange((w) => (w.weights[name] === worth ? w : { ...w, weights: { ...w.weights, [name]: worth } }))
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="seat-scoring">
      <DialogTitle id="seat-scoring">{words.title}</DialogTitle>
      <DialogContent>
        <Stack sx={{ gap: 3 }}>
          <Typography variant="body2" color="textSecondary">{words.help}</Typography>
          {groups.map(([group, names]) => (
            <Stack key={group} role="group" aria-labelledby={`scoring-${group}`} sx={{ gap: 2 }}>
              <FormLabel component="span" id={`scoring-${group}`}>{words.groups[group]}</FormLabel>
              <Box sx={pair}>
                {names.map((name) => (
                  <NumberField key={name} label={words.weight[name]} value={now.weights[name]} blank={usualWeights[name]} least={-WORTH_LIMIT} most={WORTH_LIMIT} places={2} onCommit={(next) => weigh(name, next!)} />
                ))}
              </Box>
            </Stack>
          ))}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => onChange((w) => ({ ...w, weights: usualWeights }))}>{words.reset}</Button>
        <Button onClick={onClose}>{words.done}</Button>
      </DialogActions>
    </Dialog>
  )
}
