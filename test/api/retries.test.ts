import { expect, it, vi } from 'vitest'
import type { GameView } from '../../worker/draft/view.ts'
import { env } from '../support.ts'
import { setUp } from './game-setup.ts'

it('gives up after two attempts when every save is stale', async () => {
  const { organiser, path } = await setUp()
  const batch = vi.spyOn(env.DB, 'batch').mockRejectedValue(new Error('NOT NULL constraint failed: game.version'))
  let response: Response
  let attempts: number
  try {
    response = await organiser.send('POST', `${path}/start`)
    attempts = batch.mock.calls.length
  } finally {
    batch.mockRestore()
  }
  expect(response.status).toBe(409)
  expect(await response.json()).toEqual({ error: 'Someone else changed the game. Try again.' })
  expect(attempts).toBe(2)
  expect((await organiser.ok<GameView>('GET', path)).stage).toBe('setting_up')
})
