import { expect, it } from 'vitest'
import { drawable, tileById, tiles } from '../../worker/map/tiles.ts'
import { systemLabel, systemName } from './labels.ts'

it('names a system from what is in it, never from its number', () => {
  const name = (id: string) => systemName(tileById.get(id)!)
  expect(name('25')).toEqual({ name: 'Quann', note: 'Beta wormhole' })
  expect(name('111')).toEqual({ name: 'Tarana and Oluz Station', note: '' })
  expect(name('79')).toEqual({ name: 'Alpha wormhole and asteroid field', note: '' })
  expect(name('46')).toEqual({ name: 'Empty space', note: '' })
  for (const tile of tiles.filter(drawable)) expect(systemLabel(tile, true)).not.toContain(tile.id)
})
