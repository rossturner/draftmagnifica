import { expect, it } from 'vitest'
import { usualWeights } from '../../worker/map/value.ts'
import { readLink, writeLink } from '../../worker/map/link.ts'

const base = 'spaces=27,_,39,_,43,26,H0,_,_,_,_,_,H1,_,_,_,_,_&sets=pok'

it('writes only the values that differ from the usual ones, in a fixed order, and reads them back', () => {
  const shared = readLink(`?${base}`)!
  expect(shared.weights).toEqual(usualWeights)
  expect(writeLink(shared)).not.toContain('worth')
  const weights = { ...usualWeights, supernova: -3, tech: 0, legendary: 1.25 }
  const link = writeLink({ ...shared, weights })
  expect(link).toContain('&worth=tech:0,legendary:1.25,supernova:-3')
  expect(readLink(link)!.weights).toEqual(weights)
})

it('ignores values that are not numbers or are out of range', () => {
  expect(readLink(`?${base}&worth=tech:lots,scar:99,nothing:2,station:,legendary:2`)!.weights).toEqual({ ...usualWeights, legendary: 2 })
})

it('keeps a faction in the first seat that has it', () => {
  expect(readLink(`?${base}&homes=1,1`)!.map.homes).toEqual({ 0: '1' })
  expect(readLink(`?${base}&homes=1,2,1`)!.map.homes).toEqual({ 0: '1', 1: '2' })
})

it('treats the off-board system of a faction as the faction', () => {
  expect(readLink(`?${base}&homes=17,51`)!.map.homes).toEqual({ 0: '17' })
  expect(readLink(`?${base}&homes=94,118`)!.map.homes).toEqual({ 0: '94' })
})

it('stores the home system of a faction that is named by its off-board system', () => {
  expect(readLink(`?${base}&homes=51,17`)!.map.homes).toEqual({ 0: '17' })
  expect(readLink(`?${base}&homes=118`)!.map.homes).toEqual({ 0: '94' })
  expect(readLink(`?${base}&homes=51`)!.map.homes).toEqual({ 0: '17' })
})

it('carries the name of the map in the link', () => {
  const name = "Ross & Priya's 6 + 2 #1?"
  const link = writeLink({ ...readLink(`?${base}`)!, name })
  expect(readLink(link)!.name).toBe(name)
  expect(readLink(`?${base}&name=%20%20`)!.name).toBeUndefined()
  expect(readLink(`?${base}&name=${'a'.repeat(200)}`)!.name).toHaveLength(60)
})
