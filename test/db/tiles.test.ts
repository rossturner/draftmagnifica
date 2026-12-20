import { expect, it } from 'vitest'
import { loadCatalogue } from '../../worker/db/catalogue.ts'
import { drawable, homeOf, tileById, tiles } from '../../worker/map/tiles.ts'
import { db } from '../support.ts'

it('gives every tile its own number', () => {
  expect(new Set(tiles.map((t) => t.id)).size).toBe(tiles.length)
})

it('places every tile in an expansion the site offers', async () => {
  const expansions = (await loadCatalogue(db)).expansions.map((e) => e.id)
  expect(tiles.filter((t) => !expansions.includes(t.expansion)).map((t) => t.id)).toEqual([])
})

it('names a known faction on every home system', async () => {
  const factions = (await loadCatalogue(db)).factions.map((f) => f.id)
  expect(tiles.filter((t) => t.faction && !factions.includes(t.faction)).map((t) => `${t.id} ${t.faction}`)).toEqual([])
})

it('gives hyperlanes both sides and nothing else a side', () => {
  const sided = tiles.filter((t) => /[AB]$/.test(t.id))
  expect(sided.every((t) => t.type === 'hyperlane' && t.lanes)).toBe(true)
  expect(tiles.filter((t) => t.type === 'hyperlane').length).toBe(sided.length)
  expect(sided.filter((t) => t.id.endsWith('A')).map((t) => t.id.slice(0, -1))).toEqual(sided.filter((t) => t.id.endsWith('B')).map((t) => t.id.slice(0, -1)))
})

it('draws only blue and red tiles at random, leaving out the ones with a fixed place', () => {
  const drawn = (expansion: string) => tiles.filter((t) => t.expansion === expansion && drawable(t)).length
  expect(['base', 'pok', 'te', 'ds', 'us'].map(drawn)).toEqual([32, 22, 20, 0, 24])
  const never = ['18', '112', '81', '82', '51', '118', '17', '94', '1', '83A']
  expect(never.filter((id) => drawable(tileById.get(id)!))).toEqual([])
})

it('pairs the off-board systems with the homes they belong to', () => {
  expect([homeOf('51'), homeOf('118'), homeOf('17'), homeOf('1')]).toEqual(['17', '94', '17', '1'])
})
