import { expect, it } from 'vitest'
import { joined } from './copy.ts'

it('joins a list with commas and a final "and"', () => {
  expect([[], ['1'], ['1', '2'], ['1', '2', '9']].map(joined)).toEqual(['', '1', '1 and 2', '1, 2 and 9'])
})
