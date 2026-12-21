import { expect, it, vi } from 'vitest'
import type { GameView } from '../../worker/draft/view.ts'
import { env } from '../support.ts'
import { setUp } from './game-setup.ts'

it('gives up after two attempts when every save is stale', async () => {
  const { organiser, path } = await setUp()
  const original = env.DB.batch.bind(env.DB)
  const prepare = env.DB.prepare.bind(env.DB)
  const prepared: string[] = []
  const recording = vi.spyOn(env.DB, 'prepare').mockImplementation((query) => (prepared.push(query), prepare(query)))
  let saves = 0
  const batch = vi.spyOn(env.DB, 'batch').mockImplementation((statements) => {
    if (prepared.slice(-statements.length).every((query) => query.startsWith('select'))) return original(statements)
    saves++
    return Promise.reject(new Error('NOT NULL constraint failed: game.version'))
  })
  let response: Response
  try {
    response = await organiser.send('POST', `${path}/start`)
  } finally {
    batch.mockRestore()
    recording.mockRestore()
  }
  expect(response.status).toBe(409)
  expect(await response.json()).toEqual({ error: 'Someone else changed the game. Try again.' })
  expect(saves).toBe(2)
  expect((await organiser.ok<GameView>('GET', path)).stage).toBe('setting_up')
})
