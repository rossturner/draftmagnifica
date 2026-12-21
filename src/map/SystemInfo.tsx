import { Box, Button, Chip, MenuItem, Stack, TextField, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { legendaryAbilities } from '../../worker/map/legendary.ts'
import { type Expansion, isOffBoard, type Tile, tiles } from '../../worker/map/tiles.ts'
import { copy } from '../copy.ts'
import { useCatalogue } from '../queries.ts'
import { systemName } from './labels.ts'
import { SystemTile } from './SystemTile.tsx'

const words = copy.map.info

export type SystemActions = {
  locked: boolean
  swapping: boolean
  onReplace: () => void
  onSwap: () => void
  onRemove: () => void
  onLock: () => void
}

export function SystemInfo({ tile, partners, expansions, taken = [], seat, player, named = false, titleId, lines = true, record, actions, onFaction }: {
  tile: Tile | undefined
  partners: (worm: string) => Tile[]
  expansions: readonly Expansion[]
  taken?: readonly string[]
  seat?: number
  player?: ReactNode
  named?: boolean
  titleId?: string
  lines?: boolean
  record?: ReactNode
  actions?: SystemActions | null
  onFaction?: (tile: string | null) => void
}) {
  const { data: catalogue } = useCatalogue()
  const name = (id: string | null) => catalogue?.factions.find((f) => f.id === id)?.name ?? ''
  const label = (t: Tile) => name(t.faction) || t.planets.map((p) => p.name).join(', ') || words.system(t.id)
  const homes = tiles.filter((t) => t.faction && !isOffBoard(t.id) && !taken.includes(t.id) && (t.expansion === 'base' || expansions.includes(t.expansion) || t.id === tile?.id)).sort((a, b) => label(a).localeCompare(label(b)))
  const note = named && seat === undefined && tile ? systemName(tile).note : ''
  const title = (t: Tile) => (named ? systemName(t).name : words.system(t.id))
  const partner = (t: Tile) => (named ? words.partnerNamed(t.planets.length ? systemName(t).name : copy.tile.uncapital(systemName(t).name)) : words.partner(t.id, t.planets.map((p) => p.name)))
  return (
    <Stack spacing={1.5}>
      <Typography id={titleId} variant="h6" component="h2">{seat !== undefined ? (player ?? copy.map.seat(seat + 1)) : tile ? title(tile) : copy.map.space.empty}</Typography>
      {note && <Typography>{note}</Typography>}
      {record && <Typography color="textSecondary">{record}</Typography>}
      {seat !== undefined && !tile && <Typography color="textSecondary">{words.home}</Typography>}
      {seat !== undefined && onFaction && (
        <TextField select size="small" label={words.chooseFaction} value={tile?.id ?? ''} onChange={(event) => onFaction(event.target.value || null)} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}>
          <MenuItem value="">{words.noFaction}</MenuItem>
          {homes.map((t) => <MenuItem key={t.id} value={t.id}>{label(t)}</MenuItem>)}
        </TextField>
      )}
      {tile && (
        <Box sx={{ width: { xs: 'min(100%, 300px)', md: 260 }, alignSelf: 'center' }}>
          <SystemTile id={tile.id} named={named} />
          {named && <Typography variant="body2" sx={{ mt: 0.5, textAlign: 'center', color: 'text.secondary' }}>{words.tile(tile.id)}</Typography>}
        </Box>
      )}
      {tile?.planets.map((planet) => (
        <Box key={planet.name} sx={{ borderTop: 1, borderColor: 'divider', pt: 1 }}>
          <Typography sx={{ fontWeight: 600 }}>{planet.name}</Typography>
          <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5, my: 0.5 }}>
            <Chip size="small" label={words.resources(planet.res)} />
            <Chip size="small" label={words.influence(planet.inf)} />
            {planet.trait.map((trait) => <Chip key={trait} size="small" variant="outlined" label={words.trait[trait] ?? trait} />)}
            {planet.tech.map((tech) => <Chip key={tech} size="small" variant="outlined" label={words.specialty(words.tech[tech] ?? tech)} />)}
            {planet.station && <Chip size="small" variant="outlined" label={words.station} />}
          </Stack>
          {planet.leg && legendaryAbilities[planet.name] && (
            <Box sx={{ border: 1, borderColor: '#8f6ad8', borderRadius: 1, p: 1, mt: 0.5 }}>
              <Typography variant="body2" sx={{ fontWeight: 600, color: '#c9b1ff' }}>{words.legendary(legendaryAbilities[planet.name]!.name)}</Typography>
              <Typography variant="body2">{legendaryAbilities[planet.name]!.text}</Typography>
            </Box>
          )}
        </Box>
      ))}
      {tile?.worm.map((worm) => (
        <Box key={worm} sx={{ borderTop: 1, borderColor: 'divider', pt: 1 }}>
          <Typography sx={{ fontWeight: 600 }}>{words.wormhole(worm)}</Typography>
          <Typography variant="body2" color="textSecondary">{words.partners(partners(worm).map(partner), lines)}</Typography>
        </Box>
      ))}
      {tile?.anom.map((kind) => (
        <Box key={kind} sx={{ borderTop: 1, borderColor: 'divider', pt: 1 }}>
          <Typography sx={{ fontWeight: 600 }}>{words.anomaly[kind]?.[0]}</Typography>
          <Typography variant="body2" color="textSecondary">{words.anomaly[kind]?.[1]}</Typography>
        </Box>
      ))}
      {tile && !named && !tile.planets.length && !tile.worm.length && !tile.anom.length && <Typography color="textSecondary">{words.empty}</Typography>}
      {actions && (
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
          <Button size="small" variant={tile ? 'outlined' : 'contained'} onClick={actions.onReplace}>{tile ? words.replace : words.add}</Button>
          {tile && (
            <>
              <Button size="small" variant="outlined" onClick={actions.onSwap}>{actions.swapping ? words.cancelSwap : words.swap}</Button>
              <Button size="small" variant="outlined" onClick={actions.onLock}>{actions.locked ? words.unlock : words.lock}</Button>
              <Button size="small" variant="outlined" onClick={actions.onRemove}>{words.remove}</Button>
            </>
          )}
        </Stack>
      )}
      {tile && actions?.locked && <Typography variant="body2" color="textSecondary">{words.lockedHelp}</Typography>}
      {actions?.swapping && <Typography variant="body2" role="status">{words.swapping}</Typography>}
    </Stack>
  )
}
