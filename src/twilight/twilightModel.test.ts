import { expect, it } from 'vitest'
import { homeSystemWithPlanetsOf } from '../../worker/map/build.ts'
import { choosePart, usedFor } from './twilightModel.ts'

it('takes a card away from the part it was used for, and fills nothing in by itself', () => {
  const all = { priority: 'a', home: 'b', units: 'c' }
  expect(usedFor(all, 'a')).toBe('priority')
  expect(choosePart(all, 'home', 'a')).toEqual({ home: 'a', units: 'c' })
  expect(choosePart({ priority: 'a' }, 'home', 'b')).toEqual({ priority: 'a', home: 'b' })
})

it('takes the planet cards of a Creuss or Crimson Rebellion home from its home system, not from the gate', () => {
  expect(homeSystemWithPlanetsOf('ghosts-of-creuss')).toMatchObject({ id: '51', planets: [{ name: 'Creuss' }] })
  expect(homeSystemWithPlanetsOf('crimson-rebellion')?.id).toBe('118')
  expect(homeSystemWithPlanetsOf('winnu')?.id).toBe('7')
})
