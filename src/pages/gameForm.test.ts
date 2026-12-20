import { expect, it } from 'vitest'
import { startingLink } from '../../worker/map/link.ts'
import { copy } from '../copy.ts'
import { catalogue } from '../test/fixtures.ts'
import { blank, layoutError, movedLayout, newRow, playerName, settleExpansions, toBody, withPlayers } from './gameForm.ts'

const site = (slug: string | null) => ({ slug, link: null })
const linkTo = (spaces: string) => {
  const map = { spaces: [{ q: 0, r: 0, kind: 'rex' as const }, ...spaces.split('').map((kind, r) => (kind === 'H' ? { q: 0, r: r + 1, kind: 'home' as const, seat: spaces.slice(0, r).split('H').length - 1 } : { q: 0, r: r + 1, kind: 'system' as const }))], tiles: {}, homes: {} }
  return startingLink({ slug: '', seats: 3, spaces: map.spaces })
}

it('refuses a layout on which players cannot take turns placing systems', () => {
  const online = { ...blank, systemMode: 'players' as const }
  const seven = Array.from({ length: 7 }, () => newRow())
  expect(layoutError({ ...online, layout: { slug: null, link: linkTo('HSHSH') } })).toBe(copy.form.errors.fewSystems)
  expect(layoutError({ ...online, players: seven, expansionIds: [] })).toBe(copy.form.errors.fewTiles)
  expect(layoutError({ ...online, players: seven })).toBeUndefined()
})

it('knows when the number of players has moved the game to another layout', () => {
  const all = ['pok', 'te']
  expect(movedLayout({ slug: null, players: 6 }, site(null), 7, all)).toBe(true)
  expect(movedLayout({ slug: null, players: 6 }, site(null), 6, all)).toBe(false)
  expect(movedLayout({ slug: null, players: 5 }, site(null), 5, [])).toBe(false)
  expect(movedLayout({ slug: '5-standard', players: 5 }, site('5-standard'), 5, all)).toBe(false)
  expect(movedLayout({ slug: '5-standard', players: 5 }, site(null), 5, all)).toBe(true)
  expect(movedLayout(null, site(null), 7, all)).toBe(false)
  expect(movedLayout({ slug: null, players: 6 }, { slug: null, link: linkTo('HSHSH') }, 7, all)).toBe(false)
  expect(movedLayout({ slug: null, players: 3 }, site(null), 2, all)).toBe(false)
})

it('does not blame the number of players for a layout that the expansions changed', () => {
  const restored = { ...blank, players: Array.from({ length: 5 }, () => newRow()), expansionIds: ['pok', 'te'], layout: site(null) }
  const settled = settleExpansions({ slug: '5-hyperlanes', players: 5 }, restored)
  expect(movedLayout(settled, site(null), 5, [])).toBe(false)
  const moved = { slug: '5-standard', players: 5 }
  expect(settleExpansions(moved, restored)).toBe(moved)
})

it('names a player left blank by their number', () => {
  const players = [newRow(null, 'Rachel'), newRow(), newRow(null, '  ')]
  expect(players.map((p, i) => playerName(p.name, i))).toEqual(['Rachel', 'Player 2', 'Player 3'])
})

it('starts with fewer factions per player when 3 would be too many', () => {
  expect(toBody(blank, catalogue)).toMatchObject({ method: 'dealt_sets', setSize: 3 })
  expect(toBody({ ...blank, players: Array.from({ length: 6 }, () => newRow()) }, catalogue)).toMatchObject({ setSize: 2 })
})

it('goes back to the default layout when the number of players changes', () => {
  const five = { ...blank, players: Array.from({ length: 5 }, () => newRow()), layout: site('5-hyperlanes'), layoutChanged: true }
  expect(toBody(withPlayers(five, [...five.players, newRow()]), catalogue)).toMatchObject({ layout: { slug: null, link: null } })
})
