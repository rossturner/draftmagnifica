import { expect, it } from 'vitest'
import { seeded } from '../draft/fixtures.ts'
import { boardBySlug, boards } from '../../worker/map/boards.ts'
import { dealHands, isForced, offers, rings, sharesFor, turnAt } from '../../worker/map/build.ts'
import { neighbours } from '../../worker/map/moves.ts'
import { tileById } from '../../worker/map/tiles.ts'

const systemsOf = (slug: string) => boardBySlug.get(slug)!.spaces.filter((s) => s.kind === 'system').length
const row = new Map([['a', ['b']], ['b', ['a', 'c']], ['c', ['b']]])

it('deals the tiles the rulebook gives each player and the speaker', () => {
  expect(sharesFor(5, systemsOf('5-standard'))).toEqual({ each: { blue: 4, red: 2 }, extra: { blue: 0, red: 1 } })
  expect(sharesFor(7, systemsOf('7-standard'))).toEqual({ each: { blue: 4, red: 2 }, extra: { blue: 3, red: 2 } })
  expect(sharesFor(8, systemsOf('8-hyperlanes'))).toEqual({ each: { blue: 3, red: 2 }, extra: { blue: 0, red: 0 } })
})

it('deals every layout exactly as many different tiles as it has systems', () => {
  for (const board of boards) {
    const systems = systemsOf(board.slug)
    const { hands, extras } = dealHands(board.seats, systems, ['pok', 'te'], seeded())
    expect(new Set([...hands.flat(), ...extras]).size, board.slug).toBe(systems)
    const { each, extra } = sharesFor(board.seats, systems)
    const coloursOf = (held: readonly string[]) => ({ blue: held.filter((id) => tileById.get(id)!.type === 'blue').length, red: held.filter((id) => tileById.get(id)!.type === 'red').length })
    expect(hands.map(coloursOf), board.slug).toEqual(hands.map(() => each))
    expect(coloursOf(extras), board.slug).toEqual(extra)
  }
})

it('counts rings in moves through hyperlanes', () => {
  const sizes = (slug: string) => {
    const { spaces } = boardBySlug.get(slug)!
    return rings(spaces, neighbours(spaces)).map((ring) => ring.length)
  }
  expect(sizes('6-standard')).toEqual([6, 12, 12])
  expect(sizes('9-seven-each')).toEqual([9, 18, 21, 15])
})

it('goes back and forth from the speaker and passes hands clockwise after each loop', () => {
  const turns = (passed: boolean) => Array.from({ length: 9 }, (_, i) => turnAt(i, 0, 3, 1, passed))
  expect(turns(false).map((t) => t.seat)).toEqual([1, 2, 0, 0, 2, 1, 1, 2, 0])
  expect(turns(false).every((t) => t.hand === t.seat)).toBe(true)
  expect(turns(true).map((t) => t.hand)).toEqual([1, 2, 0, 2, 1, 0, 2, 0, 1])
  expect(turnAt(0, 2, 3, 1, true)).toEqual({ seat: 1, hand: null, loop: 0 })
  expect(turnAt(2, 2, 3, 1, true)).toEqual({ seat: 1, hand: 1, loop: 0 })
})

it('allows a clash only when the hand and the open spaces leave nothing else', () => {
  const around = { b: '44' }
  expect(offers(['45', '27'], ['a', 'c'], around, row)).toEqual([{ tile: '27', key: 'a' }, { tile: '27', key: 'c' }])
  expect(offers(['45'], ['a', 'c'], around, row)).toEqual([{ tile: '45', key: 'a' }, { tile: '45', key: 'c' }])
  expect(offers(['26', '64'], ['a'], { b: '39' }, row)).toEqual([{ tile: '64', key: 'a' }])
})

it('leaves no choice when only identical systems fit one space', () => {
  expect(isForced([{ tile: '46', key: 'a' }, { tile: '47', key: 'a' }])).toBe(true)
  expect(isForced([{ tile: '46', key: 'a' }, { tile: '27', key: 'a' }])).toBe(false)
  expect(isForced([{ tile: '46', key: 'a' }, { tile: '46', key: 'c' }])).toBe(false)
})
