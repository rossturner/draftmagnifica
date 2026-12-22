import { expect, it } from 'vitest'
import { extrasFor, piecesFor, removedCards } from '../../worker/twilight/components.ts'

it('gives an orange or pink King pieces of a colour nobody else has when there are none of their own', () => {
  const players = ['orange', 'red', 'pink', 'blue', 'green', 'yellow'].map((colourId, i) => ({ id: `p${i}`, colourId }))
  const pieces = piecesFor(players, ['te'])
  expect(new Set(Object.values(pieces)).size).toBe(6)
  expect([pieces.p0, pieces.p2].sort()).toEqual(['black', 'purple'])
  expect(piecesFor(players, ['pok', 'te']).p0).toBe('orange')
})

it('names the components that homes and starting cards call for', () => {
  expect(extrasFor(['ghosts-of-creuss', 'winnu'], ['telepathic', 'planesplitter'])).toEqual(['creussGate', 'zeroToken', 'fracture'])
  expect(extrasFor(['winnu'], ['mitosis'])).toEqual([])
})

it('lists the ten cards to take out of the decks without Prophecy of Kings', () => {
  expect(removedCards(['te'])).toHaveLength(10)
  expect(removedCards(['pok', 'te'])).toHaveLength(0)
})
