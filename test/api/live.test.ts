import { exports } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { origin as site } from './browser.ts'
import { setUp } from './game-setup.ts'

function connect(path: string, cookie: string | null, origin = site) {
  return (exports as { default: Fetcher }).default.fetch(`${site}/api${path}/live`, { headers: { Upgrade: 'websocket', Origin: origin, ...(cookie ? { Cookie: cookie } : {}) } })
}

describe('live updates', () => {
  it('lets only people in the game connect, and tells them that it changed and nothing more', async () => {
    const game = await setUp()
    expect((await connect(game.path, null)).status).toBe(403)
    expect((await connect(game.path, game.players[0]!.browser.cookieHeader(), 'https://elsewhere.example')).status).toBe(403)
    const response = await connect(game.path, game.players[0]!.browser.cookieHeader())
    expect(response.status).toBe(101)
    const socket = response.webSocket!
    socket.accept()
    const message = new Promise<string>((resolve) => socket.addEventListener('message', (event) => resolve(String(event.data))))
    const renamed = await game.organiser.ok<{ version: number }>('PUT', `${game.path}/details`, { title: 'Renamed', plannedDate: null, note: 'Bring snacks' })
    const told = JSON.parse(await message)
    expect(told).toEqual({ build: expect.any(String), version: renamed.version, kind: 'changed' })
    socket.close()
  })

  it('tells open pages that the game has gone when its organiser deletes their account', async () => {
    const game = await setUp()
    const response = await connect(game.path, game.players[0]!.browser.cookieHeader())
    const socket = response.webSocket!
    socket.accept()
    const message = new Promise<string>((resolve) => socket.addEventListener('message', (event) => resolve(String(event.data))))
    await game.organiser.ok('DELETE', '/auth/me')
    expect(JSON.parse(await message)).toMatchObject({ kind: 'deleted' })
    socket.close()
  })
})
