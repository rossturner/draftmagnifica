import { screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { catalogue, organiser } from '../test/fixtures.ts'
import { blank, check, newRow } from './gameForm.ts'
import { enter, renderAt } from '../test/render.tsx'

it('creates a Milty game with pasted slices and a pick order set by the organiser', async () => {
  const { user, calls } = renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'new-id' } })
  await enter(user, await screen.findByLabelText('Title'), 'Solstice Showdown')
  for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Add a player' }))
  await user.click(await screen.findByRole('radio', { name: /Milty draft/ }))
  await user.click(screen.getByRole('radio', { name: /Pasted/ }))
  await enter(user, screen.getByRole('textbox', { name: /Slices/ }), '26, 41, 69, 77, 30\n64, 43, 27, 67, 59\n65, 44, 28, 68, 60\n66, 45, 29, 39, 61\n72, 46, 31, 40, 62\n73, 47, 32, 42, 63')
  await user.click(within(screen.getByRole('radiogroup', { name: 'Pick order' })).getByRole('radio', { name: /Set by you/ }))
  await user.click(screen.getByRole('button', { name: 'Create game' }))
  await waitFor(() =>
    expect(calls.find((c) => c.method === 'POST' && c.path === '/api/games')?.body).toMatchObject({
      setup: 'milty',
      milty: { source: 'pasted', orderMode: 'manual', bans: false },
      pasted: expect.stringContaining('26, 41, 69, 77, 30'),
    }),
  )
})

it('does not hold a Milty form back for a dealt-sets size that Milty does not use', () => {
  const players = [newRow(null, 'Rachel'), newRow(), newRow(), newRow(), newRow()]
  const errors = check({ ...blank, title: 'Solstice Showdown', players, setup: 'milty', method: 'dealt_sets', setSize: 99 }, catalogue)
  expect(errors).toEqual({})
})
