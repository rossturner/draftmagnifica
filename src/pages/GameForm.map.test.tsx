import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { boardBySlug } from '../../worker/map/boards.ts'
import { readSaved, starting, usualOptions, writeSaved } from '../../worker/map/link.ts'
import { organiser } from '../test/fixtures.ts'
import { enter, renderAt } from '../test/render.tsx'

const sent = (calls: { method: string; path: string; body: unknown }[], method: string, path: string) =>
  calls.find((call) => call.method === method && call.path === path)?.body
const card = (group: string, name: string) => within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name })

describe('choosing the map settings for a new game', () => {
  const newGamePage = (routes = {}) => renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'g1' }, ...routes })
  const addPlayers = async (user: UserEvent, count: number) => {
    for (let added = 0; added < count; added++) await user.click(await screen.findByRole('button', { name: 'Add a player' }))
  }

  it('creates a game that players build online with passed hands on a chosen layout', async () => {
    const { user, calls } = newGamePage()
    await addPlayers(user, 2)
    await user.click(card('Board layout', 'Standard'))
    await user.click(screen.getByRole('radio', { name: 'Placed at the table' }))
    await user.click(card('Speaker', 'At the table'))
    await user.click(screen.getByRole('radio', { name: 'Placed by the players online' }))
    await user.click(screen.getByRole('radio', { name: 'Hand passed after each turn' }))
    await enter(user, screen.getByRole('textbox', { name: 'Title' }), 'Friday')
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    await waitFor(() => expect(sent(calls, 'POST', '/api/games')).toMatchObject({
      systemMode: 'players', handMode: 'passed', speakerMode: 'random', layout: { slug: '5-standard', link: null },
    }))
  })

  it('uses a saved map and keeps it when the number of players changes', async () => {
    const shared = starting(boardBySlug.get('3-standard')!)
    const link = writeSaved({ ...shared, name: 'Friday map', locked: [], options: usualOptions(shared.map) })
    const { user, calls } = newGamePage({ 'GET /api/maps': { maps: [{ id: 'm1', savedAt: '2026-12-01T10:00:00.000Z', link }] } })
    await enter(user, await screen.findByRole('textbox', { name: 'Title' }), 'Friday')
    await user.click(screen.getByRole('button', { name: 'Choose a saved map' }))
    await user.click(await screen.findByRole('button', { name: /Friday map/ }))
    await addPlayers(user, 1)
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    await waitFor(() => expect(sent(calls, 'POST', '/api/games')).toMatchObject({ layout: { slug: null, link } }))
  })

  it('imports a map without the name and scoring of the map chosen before it', async () => {
    const shared = starting(boardBySlug.get('4-standard')!)
    const link = writeSaved({ ...shared, name: 'Friday map', weights: { ...shared.weights, tech: 0 }, locked: [], options: usualOptions(shared.map) })
    const { user, calls } = newGamePage({ 'GET /api/maps': { maps: [{ id: 'm1', savedAt: '2026-12-01T10:00:00.000Z', link }] } })
    await enter(user, await screen.findByRole('textbox', { name: 'Title' }), 'Friday')
    await user.click(screen.getByRole('button', { name: 'Choose a saved map' }))
    await user.click(await screen.findByRole('button', { name: /Friday map/ }))
    await user.click(await screen.findByRole('button', { name: /^Import/ }))
    await enter(user, await screen.findByRole('textbox', { name: 'Map string' }), '_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,H0,_,X,X,X,_,H1,_,X,X,X,_,H2,_,X,X,X,_')
    await user.click(screen.getByRole('button', { name: 'Open this map' }))
    await user.click(await screen.findByRole('button', { name: 'Create game' }))
    const layout = await waitFor(() => (sent(calls, 'POST', '/api/games') as { layout: { link: string } }).layout)
    expect(readSaved(layout.link)).toMatchObject({ map: { spaces: boardBySlug.get('3-standard')!.spaces }, name: undefined, weights: shared.weights })
  })

  it('goes to the map builder after creating a game whose map is placed by the organiser', async () => {
    const { user } = newGamePage()
    await enter(user, await screen.findByRole('textbox', { name: 'Title' }), 'Friday')
    await user.click(screen.getByRole('radio', { name: 'Placed by you' }))
    await user.click(screen.getByRole('button', { name: 'Create game and edit map' }))
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/game/g1/map'))
  })
})
