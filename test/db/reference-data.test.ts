import { expect, it } from 'vitest'
import { loadCatalogue } from '../../worker/db/catalogue.ts'
import { db } from '../support.ts'

it('holds every faction once, each with at least one colour', async () => {
  const { factions } = await loadCatalogue(db)
  const count = (id: string) => factions.filter((f) => f.expansionId === id).length
  expect(['base', 'pok', 'te', 'ds'].map(count)).toEqual([17, 7, 5, 34])
  expect(factions.filter((f) => f.colourIds.length === 0).map((f) => f.id)).toEqual([])
  const colours = (id: string) => factions.find((f) => f.id === id)!.colourIds
  expect(colours('mentak-coalition')).toEqual(['orange', 'yellow', 'black'])
  expect(colours('federation-of-sol')).toEqual(['blue', 'yellow'])
  expect(colours('yssaril-tribes')).toEqual(['yellow', 'red'])
  expect(colours('tnelis-syndicate')).toEqual(['green', 'red', 'yellow'])
  expect(colours('edyn-mandate')).toEqual(['black'])
  expect(factions.some((f) => f.name.includes('Keleres'))).toBe(false)
})

it('lists expansions and colours in a fixed order', async () => {
  const { expansions, colours } = await loadCatalogue(db)
  expect(expansions).toEqual([
    { id: 'base', name: 'Base game', requiresId: null },
    { id: 'pok', name: 'Prophecy of Kings', requiresId: 'base' },
    { id: 'te', name: "Thunder's Edge", requiresId: 'base' },
    { id: 'ds', name: 'Discordant Stars', requiresId: 'pok' },
    { id: 'us', name: 'Uncharted Space', requiresId: 'base' },
  ])
  expect(colours.map((c) => c.id)).toEqual(['red', 'blue', 'yellow', 'purple', 'green', 'black', 'orange', 'pink', 'grey'])
})
