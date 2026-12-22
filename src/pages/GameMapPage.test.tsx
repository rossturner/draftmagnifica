import { screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { readSaved, writeSaved } from '../../worker/map/link.ts'
import { writeMap } from '../../worker/map/strings.ts'
import { catalogue, names, organiser, player, view } from '../test/fixtures.ts'
import { address, button, more, place } from '../test/map.ts'
import { enter, refuse, renderAt, type Served } from '../test/render.tsx'

const factions = ['arborec', 'winnu', 'nomad', 'empyrean', 'nekro-virus', 'argent-flight']
const seated = names.map((name, i) => player(`p${i + 1}`, name, { seat: i + 1, result: { factionId: factions[i]!, colourId: catalogue.colours[i]!.id, kingId: null, homeId: null, rankReceived: null, drawPosition: null, priorityPosition: null, byOrganiser: false } }))
const finished = () => view({ isOrganiser: true, stage: 'ready', systemMode: 'players', players: seated, build: { position: 30, total: 30, turn: null, next: [], placements: [], hand: null, passing: null, canUndo: false } })
const openAt = (game: ReturnType<typeof view>, served: Served = {}) =>
  renderAt('/game/g1/map', { ...organiser, 'GET /api/games/g1': game, 'GET /api/maps': { maps: [] }, 'PUT /api/games/g1/map': game, ...served })

it('saves a randomised map to the game and leaves the map being built elsewhere alone', async () => {
  localStorage.setItem('map-in-progress', 'mine')
  const game = view({ isOrganiser: true, systemMode: 'organiser' })
  const { user, calls } = renderAt('/game/g1/map', { ...organiser, 'GET /api/games/g1': game, 'GET /api/maps': { maps: [] }, 'PUT /api/games/g1/map': game })
  await user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await user.click(button('Save to the game'))
  await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/game/g1'))
  const { slug, link, openedFrom } = calls.find((c) => c.method === 'PUT')!.body as { slug: null; link: string; openedFrom: string }
  expect(slug).toBeNull()
  expect(openedFrom).toBe(game.map.link)
  expect(Object.keys(readSaved(link)!.map.tiles)).toHaveLength(30)
  expect(localStorage.getItem('map-in-progress')).toBe('mine')
})

it('keeps the work, and the map it was opened from, when the game’s map has changed since', async () => {
  const opened = finished()
  const other = { ...readSaved(opened.map.link)!, name: 'Changed' }
  const changed = { ...opened, map: { ...opened.map, link: writeSaved(other) } }
  let loads = 0
  const { user, calls } = renderAt('/game/g1/map', {
    ...organiser,
    'GET /api/games/g1': () => (loads++ ? changed : opened),
    'GET /api/maps': { maps: [] },
    'PUT /api/games/g1/map': refuse(409, 'The map has changed.'),
  })
  await user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await user.click(button('Save to the game'))
  expect(await screen.findByText('The map has changed.')).toBeTruthy()
  await waitFor(() => expect(loads).toBe(2))
  await user.click(button('Save to the game'))
  await waitFor(() => expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(2))
  const [first, second] = calls.filter((c) => c.method === 'PUT').map((c) => c.body as { link: string; openedFrom: string })
  expect(second).toEqual(first)
  expect(second!.openedFrom).toBe(opened.map.link)
  expect(Object.keys(readSaved(second!.link)!.map.tiles)).toHaveLength(30)
})

it('saves a copy to My maps, the same copy again and an imported map as another, without changing the game', async () => {
  let maps: { id: string; link: string }[] = []
  const { user, calls } = openAt(finished(), {
    'GET /api/maps': () => ({ maps }),
    'PUT /api/maps/*': ({ url, body }: { url: URL; body: unknown }) => {
      const saved = { id: url.pathname.split('/').at(-1)!, link: (body as { link: string }).link }
      maps = [saved, ...maps.filter((m) => m.id !== saved.id)]
      return saved
    },
  })
  const puts = (path: string) => calls.filter((c) => c.method === 'PUT' && c.path.startsWith(path))
  await more(user, 'Save to My maps')
  const name = await screen.findByRole('textbox', { name: 'Name' })
  await user.clear(name)
  await enter(user, name, 'Friday map')
  await user.click(button('Save'))
  expect(await screen.findByText('The map is saved in My maps.')).toBeTruthy()
  await user.click(button('Randomise'))
  await more(user, 'Save to My maps')
  await waitFor(() => expect(puts('/api/maps/')).toHaveLength(2))
  const [first, second] = puts('/api/maps/')
  expect(second!.path).toBe(first!.path)
  expect(readSaved((second!.body as { link: string }).link)!.name).toBe('Friday map')
  await user.click(button('Undo'))
  await more(user, 'Import and export')
  await enter(user, await screen.findByRole('textbox', { name: 'Map string' }), writeMap({ ...readSaved(view().map.link)!.map, tiles: { '0,-1': '27' } }))
  await user.click(button('Open this map'))
  await more(user, 'Save to My maps')
  await user.click(await screen.findByRole('button', { name: 'Save' }))
  await waitFor(() => expect(puts('/api/maps/')).toHaveLength(3))
  expect(puts('/api/maps/')[2]!.path).not.toBe(first!.path)
  await user.click(button('Undo'))
  await more(user, 'Save to My maps')
  await waitFor(() => expect(puts('/api/maps/')).toHaveLength(4))
  expect(puts('/api/maps/')[3]!.path).toBe(first!.path)
  await user.click(button('Save to the game'))
  await waitFor(() => expect(address()).toBe('/game/g1'))
  expect(puts('/api/games/')).toHaveLength(0)
})

it('stops changes while saving, and leaves someone who has gone elsewhere where they are', async () => {
  let finish = () => {}
  const saved = new Promise<void>((resolve) => (finish = resolve))
  const game = view({ isOrganiser: true, systemMode: 'organiser' })
  const { user, navigate, client } = openAt(game, { 'PUT /api/games/g1/map': () => saved.then(() => game) })
  await user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await user.click(button('Save to the game'))
  expect(button('Randomise').closest('[inert]')).toBeTruthy()
  navigate('/boards')
  finish()
  await waitFor(() => expect(client.isMutating()).toBe(0))
  expect(address()).toBe('/boards')
})

it('edits only the board layout of a game whose systems are placed at the table', async () => {
  const { user, calls } = openAt(view({ isOrganiser: true, systemMode: 'table' }))
  await user.click(await screen.findByRole('button', { name: 'Remove' }))
  await user.click(place('1,-3'))
  await user.click(button('Save to the game'))
  await waitFor(() => expect(address()).toBe('/game/g1'))
  const { map } = readSaved((calls.find((c) => c.method === 'PUT')!.body as { link: string }).link)!
  expect(map.spaces.filter((s) => s.kind === 'system')).toHaveLength(29)
  expect(map.tiles).toEqual({})
})

it('asks before leaving with unsaved changes', async () => {
  const { user, calls } = openAt(view({ isOrganiser: true, systemMode: 'organiser' }))
  await user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await user.click(screen.getByRole('link', { name: 'Back to the game' }))
  expect(address()).toBe('/game/g1/map')
  await user.click(await screen.findByRole('button', { name: 'Discard changes' }))
  await waitFor(() => expect(address()).toBe('/game/g1'))
  expect(calls.some((c) => c.method === 'PUT')).toBe(false)
})
