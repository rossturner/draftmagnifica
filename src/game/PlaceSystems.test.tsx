import { act, screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { readSaved, writeSaved } from '../../worker/map/link.ts'
import { names, organiser, player, view } from '../test/fixtures.ts'
import { refuse, reading, renderAt } from '../test/render.tsx'
import { latestSocket } from '../test/socket.ts'

const result = { factionId: 'winnu', colourId: 'red', kingId: null, homeId: null, rankReceived: null, drawPosition: null, priorityPosition: null, byOrganiser: false }
const building = (changes: object = {}, game: object = {}) =>
  view({
    stage: 'ready', method: 'assigned', systemMode: 'players', handMode: 'passed', speakerPlayerId: 'p1',
    players: names.map((name, i) => player(`p${i + 1}`, name, { seat: i + 1, result })),
    me: { playerId: 'p1', ban: null, ranking: null, colourRanking: [], set: [], pick: null },
    build: { position: 0, total: 30, turn: { playerId: 'p1', extra: false, twice: false }, next: ['p2', 'p3', 'p4', 'p5', 'p6', 'p6'].map((playerId, i) => ({ playerId, afterHandover: i === 5 })), placements: [], hand: ['25', '44'], passing: { toPlayerId: 'p2' }, canUndo: false, ...changes },
    ...game,
  })

it('places the chosen system in the chosen space', async () => {
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': building(), 'POST /api/games/g1/map/placements': building({ position: 1, turn: { playerId: 'p2', extra: false, twice: false } }) })
  const step = await screen.findByRole('region', { name: 'Map' })
  await user.click(within(step).getByRole('radio', { name: /Quann/ }))
  await user.click(step.querySelector('[data-space="0,-1"]')!)
  await user.click(within(step).getByRole('button', { name: 'Place system' }))
  await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ position: 0, tile: '25', key: '0,-1' }))
})

it('keeps the chosen system and space when the game changes', async () => {
  let fetched = 0
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': () => building({}, { version: ++fetched, title: fetched > 1 ? 'Renamed' : 'Solstice Showdown' }), 'POST /api/games/g1/map/placements': building() })
  const step = await screen.findByRole('region', { name: 'Map' })
  await user.click(within(step).getByRole('radio', { name: /Quann/ }))
  await user.click(step.querySelector('[data-space="0,-1"]')!)
  act(() => latestSocket().open())
  act(() => latestSocket().receive({ build: 'test', version: 2, kind: 'changed' }))
  await screen.findByRole('heading', { level: 1, name: 'Renamed' })
  await user.click(within(screen.getByRole('region', { name: 'Map' })).getByRole('button', { name: 'Place system' }))
  await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ position: 0, tile: '25', key: '0,-1' }))
})

it('keeps the chosen system and space while the details of a placed system are open', async () => {
  const { map } = view()
  const saved = readSaved(map.link)!
  const link = writeSaved({ ...saved, map: { ...saved.map, tiles: { '0,-1': '26' } } })
  const placements = [{ key: '0,-1', tile: '26', playerId: 'p2', name: 'Marcus', automatic: false, byOrganiser: false, extra: false }]
  const game = building({ position: 1, placements }, { map: { ...map, link } })
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': game, 'POST /api/games/g1/map/placements': game })
  const step = await screen.findByRole('region', { name: 'Map' })
  await user.click(within(step).getByRole('radio', { name: /Quann/ }))
  await user.click(step.querySelector('[data-space="0,1"]')!)
  await user.click(step.querySelector('[data-space="0,-1"]')!)
  const details = await screen.findByRole('dialog', { name: 'Lodor' })
  expect(within(details).getByText(reading('Placed by Marcus'))).toBeTruthy()
  await user.click(within(details).getByRole('button', { name: 'Close' }))
  await user.click(await screen.findByRole('button', { name: 'Place system' }))
  await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ position: 1, tile: '25', key: '0,1' }))
})

it('asks the organiser before fetching the hand of the player whose turn it is', async () => {
  const game = building({ hand: null }, { isOrganiser: true, me: null })
  const { user, calls } = renderAt('/game/g1', { ...organiser, 'GET /api/games/g1': game, 'GET /api/games/g1/links': { links: [] }, 'GET /api/games/g1/map/hand': { playerId: 'p1', position: 0, held: ['25'] } })
  await user.click(await screen.findByRole('button', { name: 'Place for Hannah' }))
  expect(calls.some((c) => c.path.endsWith('/hand'))).toBe(false)
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Show the hand' }))
  expect(await screen.findByRole('radio', { name: /Quann/ })).toBeTruthy()
})

it('keeps a refused placement in view after fetching the game again, until the next turn', async () => {
  const at = (position: number) => building({ position })
  const games = [at(0), at(5), at(6), at(5)]
  const { user } = renderAt('/game/g1', { 'GET /api/games/g1': () => games.shift(), 'POST /api/games/g1/map/placements': refuse(409, 'Another system has been placed.') })
  await user.click(await screen.findByRole('radio', { name: /Quann/ }))
  await user.click(document.querySelector('[role="region"] [data-space="0,-1"]')!)
  await user.click(screen.getByRole('button', { name: 'Place system' }))
  expect(await screen.findByText('Another system has been placed.')).toBeTruthy()
  await screen.findByText('5 of 30 systems placed')
  expect(screen.getByText('Another system has been placed.')).toBeTruthy()
  act(() => latestSocket().receive({ build: 'test', version: 1, kind: 'changed' }))
  await screen.findByText('6 of 30 systems placed')
  expect(screen.queryByText('Another system has been placed.')).toBeNull()
  act(() => latestSocket().receive({ build: 'test', version: 2, kind: 'changed' }))
  await screen.findByText('5 of 30 systems placed')
  expect(screen.queryByText('Another system has been placed.')).toBeNull()
})

it('keeps a refusal in view when the game fetched again has finished or reopened the map', async () => {
  const last = building({ position: 29, canUndo: true })
  const finished = building({ position: 30, turn: null, next: [], hand: null, passing: null, canUndo: true })
  const games = [last, finished, last]
  const { user, calls } = renderAt('/game/g1', {
    'GET /api/games/g1': () => games.shift(),
    'POST /api/games/g1/map/placements': refuse(409, 'Another system has been placed.'),
    'DELETE /api/games/g1/map/placements/last': refuse(409, 'Another player has placed a system since then.'),
  })
  await user.click(await screen.findByRole('radio', { name: /Quann/ }))
  await user.click(document.querySelector('[role="region"] [data-space="0,-1"]')!)
  await user.click(screen.getByRole('button', { name: 'Place system' }))
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Another system has been placed.'))
  expect(screen.queryByRole('button', { name: 'Place system' })).toBeNull()
  await user.click(screen.getByRole('button', { name: /^Map/ }))
  await user.click(await screen.findByRole('button', { name: 'Take back placement' }))
  await screen.findByText('29 of 30 systems placed')
  expect(calls.find((c) => c.method === 'DELETE')?.body).toEqual({ position: 30 })
  expect(screen.getByRole('alert').textContent).toContain('Another player has placed a system since then.')
})

it('drops a failed request for a hand when the turn passes', async () => {
  const organising = { isOrganiser: true, me: null }
  const games = [building({ hand: null }, organising), building({ hand: null, position: 1, turn: { playerId: 'p2', extra: false, twice: false } }, organising)]
  const { user } = renderAt('/game/g1', { ...organiser, 'GET /api/games/g1': () => games.length > 1 ? games.shift() : games[0], 'GET /api/games/g1/links': { links: [] }, 'GET /api/games/g1/map/hand': refuse(500, 'Something went wrong.') })
  await user.click(await screen.findByRole('button', { name: 'Place for Hannah' }))
  games.unshift(building({ hand: null }, organising))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Show the hand' }))
  expect(await screen.findByText('Something went wrong.')).toBeTruthy()
  act(() => latestSocket().receive({ build: 'test', version: 1, kind: 'changed' }))
  await screen.findByRole('button', { name: 'Place for Marcus' })
  expect(screen.queryByText('Something went wrong.')).toBeNull()
  games.unshift(building({ hand: null }, organising))
  act(() => latestSocket().receive({ build: 'test', version: 2, kind: 'changed' }))
  await screen.findByRole('button', { name: 'Place for Hannah' })
  expect(screen.queryByText('Something went wrong.')).toBeNull()
})
