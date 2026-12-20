import { expect, it } from 'vitest'
import { copy, joined } from './copy.ts'

it('joins a list with commas and a final "and"', () => {
  expect([[], ['1'], ['1', '2'], ['1', '2', '9']].map(joined)).toEqual(['', '1', '1 and 2', '1, 2 and 9'])
})

it('writes lists of seats with commas, in the panel and for a screen reader', () => {
  expect(copy.map.info.owner([1, 2, 9], 3)).toBe('Shared by seats 1, 2 and 9, 3 moves from home.')
  expect(copy.map.space.countsFor('1 2 9')).toBe('Nearest to seats 1, 2 and 9')
  expect(copy.map.space.countsFor('1 2')).toBe('Nearest to seats 1 and 2')
  expect(copy.map.space.countsFor('4')).toBe('Nearest to seat 4')
})

it('writes the other lists with the same helper', () => {
  expect(copy.boards.needs(['A', 'B', 'C'])).toBe('Hyperlanes from A, B and C')
  expect(copy.boards.differ(['One', 'Two', 'Three'])).toBe('The highlighted rows differ between seats: one, two and three.')
  expect(copy.map.info.partners(['a', 'b', 'c'])).toBe('Connects to a, b and c, shown by the lines on the map.')
})
