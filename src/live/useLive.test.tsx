import { screen } from '@testing-library/react'
import { act } from 'react'
import { expect, it } from 'vitest'
import { view } from '../test/fixtures.ts'
import { refuse, renderAt } from '../test/render.tsx'
import { latestSocket } from '../test/socket.ts'

it('fetches the game when told it has changed, and only for a newer version', async () => {
  let fetched = 0
  const games = () => {
    fetched++
    return view({ version: fetched === 1 ? 1 : 3, title: fetched > 1 ? 'Renamed' : 'Solstice Showdown' })
  }
  const { client } = renderAt('/game/g1', { 'GET /api/games/g1': games })
  await screen.findByRole('heading', { level: 1, name: 'Solstice Showdown' })
  act(() => latestSocket().open())
  act(() => latestSocket().receive({ build: 'test', version: 1, kind: 'changed' }))
  act(() => latestSocket().receive({ build: 'test', version: 3, kind: 'changed' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Renamed' })).toBeTruthy()
  act(() => latestSocket().receive({ build: 'test', version: 2, kind: 'changed' }))
  act(() => latestSocket().receive({ build: 'test', version: 3, kind: 'changed' }))
  expect(client.isFetching()).toBe(0)
  expect(fetched).toBe(2)
})

it('fetches the game once when the connection is refused, and shows the refusal', async () => {
  let fetched = 0
  renderAt('/game/g1', { 'GET /api/games/g1': () => (++fetched === 1 ? view() : refuse(403, 'Open your personal link to see this game.')) })
  await screen.findByRole('heading', { level: 1, name: 'Solstice Showdown' })
  act(() => latestSocket().close())
  expect(await screen.findByText('The organiser of the game has a link for each player.')).toBeTruthy()
  expect(fetched).toBe(2)
})
