import { screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { usualRulesFor } from '../../worker/milty/styles.ts'
import { catalogue, names, organiser, player, view } from '../test/fixtures.ts'
import { blank, check, fromGame, newRow, toBody } from './gameForm.ts'
import { enter, refuse, renderAt } from '../test/render.tsx'

it('creates a Milty EQ game with pasted slices, bans and a pick order set by the organiser', async () => {
  const { user, calls } = renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'new-id' } })
  await enter(user, await screen.findByLabelText('Title'), 'Solstice Showdown')
  for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Add a player' }))
  await user.click(await screen.findByRole('radio', { name: /Milty draft/ }))
  await user.click(within(screen.getByRole('radiogroup', { name: 'Slices' })).getByRole('radio', { name: /Milty EQ/ }))
  await user.click(within(screen.getByRole('radiogroup', { name: 'Slices made' })).getByRole('radio', { name: /Set by you/ }))
  await enter(user, screen.getByRole('textbox', { name: /Slices/ }), '26, 41, 69, 30\n64, 43, 27, 59\n65, 44, 28, 60\n66, 45, 29, 61\n72, 46, 31, 62\n73, 47, 32, 63')
  await user.click(within(screen.getByRole('radiogroup', { name: 'Factions' })).getByRole('radio', { name: /Bans first/ }))
  await user.click(within(screen.getByRole('radiogroup', { name: 'Pick order' })).getByRole('radio', { name: /Set by you/ }))
  await user.click(screen.getByRole('button', { name: 'Create game' }))
  await waitFor(() =>
    expect(calls.find((c) => c.method === 'POST' && c.path === '/api/games')?.body).toMatchObject({
      setup: 'milty',
      milty: { style: 'eq', source: 'pasted', orderMode: 'manual', bans: true },
      pasted: expect.stringContaining('26, 41, 69, 30'),
    }),
  )
})

it('shows why the site refused a Milty EQ game with pasted slices', async () => {
  const message = 'The pasted slices hold 4 legendary planets, and the slice rules allow at most 3.'
  const { user } = renderAt('/games/new', { ...organiser, 'POST /api/games': refuse(400, message, 'pasted') })
  await enter(user, await screen.findByLabelText('Title'), 'Solstice Showdown')
  for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Add a player' }))
  await user.click(await screen.findByRole('radio', { name: /Milty draft/ }))
  await user.click(within(screen.getByRole('radiogroup', { name: 'Slices' })).getByRole('radio', { name: /Milty EQ/ }))
  await user.click(within(screen.getByRole('radiogroup', { name: 'Slices made' })).getByRole('radio', { name: /Set by you/ }))
  await enter(user, screen.getByRole('textbox', { name: /Slices/ }), '26, 41, 98, 30\n64, 43, 27, 59\n65, 44, 28, 60\n66, 45, 29, 61\n72, 46, 97, 62\n73, 47, 32, 63')
  await user.click(screen.getByRole('button', { name: 'Create game' }))
  expect(await screen.findByText(message)).toBeTruthy()
})

it('does not hold a Milty form back for a dealt-sets size that Milty does not use', () => {
  const players = [newRow(null, 'Rachel'), newRow(), newRow(), newRow(), newRow()]
  const errors = check({ ...blank, title: 'Solstice Showdown', players, setup: 'milty', method: 'dealt_sets', setSize: 99 }, catalogue)
  expect(errors).toEqual({})
})

it('refuses fewer slices than players, and more than the systems allow, only when the site makes them', () => {
  const players = [newRow(null, 'Rachel'), newRow(), newRow(), newRow(), newRow(), newRow()]
  const values = { ...blank, title: 'Solstice Showdown', players, setup: 'milty' as const, expansionIds: ['pok'] }
  const refused = (sliceCount: number | null, changes = {}) => check({ ...values, sliceCount, ...changes }, catalogue).sliceCount !== undefined
  expect([5, 6, null, 9, 10, 6.5].map((count) => refused(count))).toEqual([true, false, false, false, true, true])
  expect(refused(5, { mode: 'twilight', expansionIds: ['pok', 'te'] })).toBe(true)
  expect(refused(5, { source: 'pasted' })).toBe(false)
})

it('refuses a faction pool smaller than the players or larger than the factions there are, except in Twilight’s Fall', () => {
  const players = [newRow(null, 'Rachel'), newRow(), newRow(), newRow(), newRow(), newRow()]
  const values = { ...blank, title: 'Solstice Showdown', players, setup: 'milty' as const, expansionIds: ['pok'] }
  const refused = (poolSize: number | null, changes = {}) => check({ ...values, poolSize, ...changes }, catalogue).poolSize !== undefined
  expect([5, 6, null, 15, 16].map((count) => refused(count))).toEqual([true, false, false, false, true])
  expect(refused(99, { mode: 'twilight', expansionIds: ['pok', 'te'] })).toBe(false)
})

it('keeps the style of a Milty EQ game when its settings are saved', () => {
  const rules = { ...usualRulesFor.eq, maxValue: 9, minAlpha: 1 }
  const milty = { style: 'eq' as const, sliceCount: 7, poolSize: 9, bans: false, source: 'random' as const, orderMode: 'random' as const, rules, slices: [], fixed: {}, pool: [], order: [], picks: [], turn: null, canTakeBack: false }
  const game = view({ setup: 'milty', players: names.slice(0, 6).map((name, i) => player(`p${i}`, name)), milty })
  expect(toBody(fromGame(game), catalogue).milty).toMatchObject({ style: 'eq', rules })
})
