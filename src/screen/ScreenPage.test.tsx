import { screen } from '@testing-library/react'
import { act } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { screenView } from '../test/fixtures.ts'
import { renderAt } from '../test/render.tsx'
import { latestSocket } from '../test/socket.ts'

afterEach(() => {
  vi.useRealTimers()
})

it('fetches once a minute while its connection is lost', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  let fetched = 0
  renderAt('/game/g1/screen', { 'GET /api/games/g1/screen': () => { fetched++; return screenView() } })
  await screen.findByText(/Round 3/)
  act(() => latestSocket().open())
  act(() => latestSocket().close())
  await act(async () => { await vi.advanceTimersByTimeAsync(6_000) })
  await act(async () => { await vi.advanceTimersByTimeAsync(60_000) })
  expect(fetched).toBeGreaterThanOrEqual(2)
})
