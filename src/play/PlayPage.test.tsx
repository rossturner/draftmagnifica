import { screen, waitFor, within } from '@testing-library/react'
import { act } from 'react'
import { expect, it } from 'vitest'
import { playView } from '../test/fixtures.ts'
import { enter, refuse, renderAt } from '../test/render.tsx'
import { latestSocket } from '../test/socket.ts'

const posted = (calls: { method: string; path: string; body: unknown }[]) => calls.filter((c) => c.method === 'POST' && c.path.endsWith('/play/records')).map((c) => c.body as { requestId: string; action: object })

it('ends the acting player’s turn', async () => {
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': playView(), 'POST /api/games/g1/play/records': playView() })
  await user.click(await screen.findByRole('button', { name: 'End turn' }))
  await waitFor(() => expect(posted(calls)[0]!.action).toEqual({ kind: 'endTurn', playerId: 'p1' }))
})

it('gives a strategy card to the player choosing', async () => {
  const game = playView({ phase: 'strategy', chooser: 'p3', acting: null })
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': game, 'POST /api/games/g1/play/records': game })
  await user.click(await screen.findByRole('button', { name: /Technology/ }))
  await waitFor(() => expect(posted(calls)[0]!.action).toEqual({ kind: 'choose', card: 'technology', chooser: 'p3' }))
})

it('asks before adding a point recorded a moment ago, then adds it', async () => {
  const replies = [refuse(409, 'This player gained a point from this a moment ago.', 'again'), playView()]
  const { user, calls } = renderAt('/game/g1?tab=points', { 'GET /api/games/g1': playView(), 'POST /api/games/g1/play/records': () => replies.shift() })
  await user.click(await screen.findByRole('button', { name: 'Add points' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Imperial Rider' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Marcus' }))
  await user.click(within(await screen.findByRole('dialog', { name: /moment ago/ })).getByRole('button', { name: 'Add another point' }))
  await waitFor(() => expect(posted(calls)[1]!.action).toMatchObject({ kind: 'points', source: 'imperial-rider', again: true }))
})

it('sends the same request ID again after a lost response', async () => {
  const replies: unknown[] = [() => { throw new TypeError('Failed to fetch') }, playView()]
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': playView(), 'POST /api/games/g1/play/records': () => { const reply = replies.shift(); return typeof reply === 'function' ? reply() : reply } })
  await user.click(await screen.findByRole('button', { name: 'Pass' }))
  await screen.findByRole('alert')
  await user.click(screen.getByRole('button', { name: 'Pass' }))
  await waitFor(() => expect(posted(calls)).toHaveLength(2))
  expect(posted(calls)[1]!.requestId).toBe(posted(calls)[0]!.requestId)
})

it('undoes the last record with the counter the page has seen', async () => {
  const game = playView({ history: [{ position: 11, round: 1, phase: 'action', holder: null, kind: 'pass', card: null, fromCard: null, description: null, refersTo: null, players: [{ playerId: 'p2', role: 'player', points: 0 }], recordedByName: 'Hannah', byOrganiser: false, recordedAt: '2027-01-16T12:00:00.000Z' }] })
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': game, 'DELETE /api/games/g1/play/records/last': game })
  await user.click(await screen.findByRole('button', { name: /^Undo/ }))
  await waitFor(() => expect(calls.find((c) => c.method === 'DELETE')?.body).toEqual({ counter: 12 }))
})

it('sends a new request ID for the same action once the game has moved on', async () => {
  const replies: unknown[] = [() => { throw new TypeError('Failed to fetch') }, playView()]
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': playView(), 'POST /api/games/g1/play/records': () => { const reply = replies.shift(); return typeof reply === 'function' ? reply() : reply } })
  await user.click(await screen.findByRole('button', { name: 'Pass' }))
  await screen.findByRole('alert')
  act(() => latestSocket().receive({ build: 'test', version: 8, kind: 'play', play: playView({ counter: 14 }).play }))
  await user.click(screen.getByRole('button', { name: 'Pass' }))
  await waitFor(() => expect(posted(calls)).toHaveLength(2))
  expect(posted(calls)[1]!.requestId).not.toBe(posted(calls)[0]!.requestId)
})

it('keeps Add points open when someone else moves the game to the next round', async () => {
  const { user } = renderAt('/game/g1', { 'GET /api/games/g1': playView({ phase: 'agenda', acting: null, custodiansTaken: true }) })
  await user.click(within(await screen.findByRole('region', { name: 'Agendas' })).getByRole('button', { name: 'Add points' }))
  await screen.findByRole('dialog')
  act(() => latestSocket().receive({ build: 'test', version: 8, kind: 'play', play: playView({ round: 4, phase: 'strategy', chooser: 'p3', acting: null, counter: 13 }).play }))
  await screen.findByRole('button', { name: 'Start the action phase', hidden: true })
  expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Imperial Rider' })).toBeTruthy()
})

const benediction = () => playView({ phase: 'benediction', acting: null, tyrant: 'p5', turnOrder: [], passed: [] }, { mode: 'twilight' })

it('records the edict the tyrant resolved, and asks who is censured', async () => {
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': benediction(), 'POST /api/games/g1/play/records': benediction() })
  await user.click(await screen.findByRole('radio', { name: /Censure/ }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Priya/ }))
  await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ action: { kind: 'edict', edict: 'censure', playerId: 'p3' } }))
})

it('replaces the tyrant’s edict, not an extra one, when another is selected', async () => {
  const resolved = playView({ phase: 'benediction', acting: null, tyrant: 'p5', turnOrder: [], passed: [], edicts: [{ id: 'bless', round: 3, position: 12, playerId: null, at: 3, active: false, extra: false }, { id: 'foretell', round: 3, position: 13, playerId: null, at: 3, active: false, extra: true }], history: [{ position: 12, round: 3, phase: 'benediction', holder: null, kind: 'edict', card: 'bless', fromCard: null, description: null, refersTo: null, players: [], recordedByName: null, byOrganiser: true, recordedAt: '2027-01-16T12:00:00.000Z' }, { position: 13, round: 3, phase: 'benediction', holder: null, kind: 'extraEdict', card: 'foretell', fromCard: null, description: null, refersTo: null, players: [], recordedByName: null, byOrganiser: true, recordedAt: '2027-01-16T12:00:00.000Z' }] }, { mode: 'twilight' })
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': resolved, 'POST /api/games/g1/play/records': resolved })
  await user.click(await screen.findByRole('radio', { name: /Arise/ }))
  await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ action: { kind: 'edict', edict: 'arise', replaces: 12 } }))
})

const withCards = (held: Record<string, string[]> = { p1: ['mitosis'], p2: ['pillage'] }) => playView({ held }, { mode: 'twilight', expansionIds: ['pok', 'te'] })

it('warns before adding a card that another player holds, then records it', async () => {
  const { user, calls } = renderAt('/game/g1?tab=cards', { 'GET /api/games/g1': withCards(), 'POST /api/games/g1/play/records': withCards() })
  await user.click(await screen.findByRole('button', { name: 'Add card for Hannah' }))
  await enter(user, screen.getByRole('searchbox'), 'pillage')
  await user.click(screen.getByRole('button', { name: /^Pillage/ }))
  expect(calls.some((c) => c.method === 'POST')).toBe(false)
  await user.click(within(await screen.findByRole('dialog', { name: /Pillage/ })).getByRole('button', { name: 'Add card' }))
  await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ action: { kind: 'gainCard', card: 'pillage', playerId: 'p1' } }))
})

it('adds an ordinary card at once, and removes a card from one player', async () => {
  const { user, calls } = renderAt('/game/g1?tab=cards', { 'GET /api/games/g1': withCards(), 'POST /api/games/g1/play/records': withCards() })
  await user.click(await screen.findByRole('button', { name: 'Add card for Hannah' }))
  await enter(user, screen.getByRole('searchbox'), 'fabrication')
  await user.click(screen.getByRole('button', { name: /^Fabrication/ }))
  await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ action: { kind: 'gainCard', card: 'fabrication', playerId: 'p1' } }))
  await user.click(screen.getByRole('button', { name: 'Hannah' }))
  await user.click(await screen.findByRole('button', { name: 'Remove Mitosis' }))
  await waitFor(() => expect(calls.filter((c) => c.method === 'POST')[1]?.body).toMatchObject({ action: { kind: 'loseCard', card: 'mitosis', playerId: 'p1' } }))
})

it('keeps the search when the warning about a moving card is cancelled', async () => {
  const { user, calls } = renderAt('/game/g1?tab=cards', { 'GET /api/games/g1': withCards() })
  await user.click(await screen.findByRole('button', { name: 'Add card for Hannah' }))
  await enter(user, screen.getByRole('searchbox'), 'pillage')
  await user.click(screen.getByRole('button', { name: /^Pillage/ }))
  await user.click(within(await screen.findByRole('dialog', { name: /Pillage/ })).getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('pillage'))
  expect(calls.some((c) => c.method === 'POST')).toBe(false)
})
