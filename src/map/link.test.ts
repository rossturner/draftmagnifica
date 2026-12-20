import { expect, it } from 'vitest'
import { readLink, writeLink } from './link.ts'

const base = 'spaces=27,_,39,_,43,26,H0,_,_,_,_,_,H1,_,_,_,_,_&sets=pok'

it('writes the switched off ingredients in a fixed order', () => {
  const shared = readLink(`?${base}`)!
  expect(writeLink({ ...shared, off: ['legendary', 'tech'] })).toContain('&off=tech,legendary')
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
