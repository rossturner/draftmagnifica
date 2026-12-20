import { Typography } from '@mui/material'
import { sharesFor } from '../../worker/map/build.ts'
import type { Space } from '../../worker/map/spaces.ts'
import { expansionsOf } from '../../worker/map/strings.ts'
import { copy } from '../copy.ts'

const words = copy.boards

function factsOf(spaces: Space[]): string[] {
  const systems = spaces.filter((s) => s.kind === 'system').length
  const homes = spaces.filter((s) => s.kind === 'home').length
  const used = new Set<string>(expansionsOf({ spaces, tiles: {}, homes: {} }))
  const names = Object.entries(copy.expansions).filter(([id]) => used.has(id)).map(([, name]) => name)
  const shares = homes > 0 && systems >= homes ? sharesFor(homes, systems) : null
  return [
    words.systems(systems),
    ...(shares ? [words.each(shares.each)] : []),
    ...(shares && shares.extra.blue + shares.extra.red > 0 ? [words.extra(shares.extra)] : []),
    ...(names.length ? [words.needs(names)] : []),
  ]
}

export function LayoutFacts({ spaces }: { spaces: Space[] }) {
  return factsOf(spaces).map((fact) => <Typography key={fact} component="div" variant="body2" sx={{ color: 'text.secondary' }}>{fact}</Typography>)
}
