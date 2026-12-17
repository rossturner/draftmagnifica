import { expect, it } from 'vitest'
import { loadCatalogue } from '../../worker/db/catalogue.ts'
import { db } from '../support.ts'

it('holds every faction once, with colours for all but Discordant Stars', async () => {
  const { factions } = await loadCatalogue(db)
  const count = (id: string) => factions.filter((f) => f.expansionId === id).length
  expect(['base', 'pok', 'te', 'ds'].map(count)).toEqual([17, 7, 5, 34])
  const wrong = factions.filter((f) => f.colourIds.length > 0 === (f.expansionId === 'ds')).map((f) => f.id)
  expect(wrong).toEqual([])
  expect(factions.find((f) => f.id === 'mentak-coalition')!.colourIds).toEqual(['yellow', 'orange', 'black'])
  expect(factions.some((f) => f.name.includes('Keleres'))).toBe(false)
})

it('lists expansions and colours in a fixed order', async () => {
  const { expansions, colours } = await loadCatalogue(db)
  expect(expansions).toEqual([
    { id: 'base', name: 'Base game', requiresId: null },
    { id: 'pok', name: 'Prophecy of Kings', requiresId: 'base' },
    { id: 'te', name: "Thunder's Edge", requiresId: 'base' },
    { id: 'ds', name: 'Discordant Stars', requiresId: 'pok' },
  ])
  expect(colours.map((c) => c.id)).toEqual(['red', 'blue', 'yellow', 'purple', 'green', 'black', 'orange', 'pink', 'grey'])
})
