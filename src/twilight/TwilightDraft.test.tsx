import { screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { kings } from '../../worker/twilight/cards.ts'
import { names, player, view } from '../test/fixtures.ts'
import { renderAt } from '../test/render.tsx'

const card = (id: string) => ({ card: id, automatic: false })
const me = { hand: null, kept: [], passesTo: 'p2', assigned: null, kingIds: [], splice: null, starting: null }
const twilight = (phase: string, mine: object) => view({
  mode: 'twilight', stage: 'picking', expansionIds: ['pok', 'te'],
  players: names.map((name, i) => player(`p${i + 1}`, name)),
  me: { playerId: 'p1', ban: null, ranking: null, colourRanking: [], set: [], pick: null },
  twilight: { dealing: 'even', packCount: null, phase, choosing: ['p1'], keptCounts: null, submitted: [], objectives: [], packs: [], revealed: null, starting: null, me: { ...me, ...mine } },
} as never)

it('keeps the selected reference card', async () => {
  const game = twilight('cards', { hand: ['barony-of-letnev', 'embers-of-muaat', 'winnu'] })
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': game, 'POST /api/games/g1/twilight/keeps': game })
  await user.click(await screen.findByRole('radio', { name: /Muaat/ }))
  await user.click(screen.getByRole('button', { name: /^Keep/ }))
  await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ card: 'embers-of-muaat', held: 0 }))
})

it('warns before taking a card from another part, then sends the parts and the ranking', async () => {
  const game = twilight('assign', { kept: ['barony-of-letnev', 'universities-of-jol-nar', 'embers-of-muaat'].map(card) })
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': game, 'PUT /api/games/g1/twilight/assignment': game })
  const part = async (name: string, from: RegExp) => user.click(within(await screen.findByRole('radiogroup', { name })).getByRole('radio', { name: from }))
  await part('Priority number', /Letnev/)
  await part('Home system', /Letnev/)
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }))
  await part('Home system', /Jol-Nar/)
  await part('Starting units', /Muaat/)
  for (const king of kings.slice(0, 6)) await user.click(screen.getByRole('button', { name: `Rank ${king.name}` }))
  await user.click(screen.getByRole('button', { name: 'Submit choices' }))
  await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ priority: 'barony-of-letnev', home: 'universities-of-jol-nar', units: 'embers-of-muaat', kingIds: kings.slice(0, 6).map((k) => k.id) }))
})

it('goes back to the saved choices without sending when changing them is cancelled', async () => {
  const assigned = { priority: 'barony-of-letnev', home: 'universities-of-jol-nar', units: 'embers-of-muaat' }
  const game = twilight('assign', { kept: ['barony-of-letnev', 'universities-of-jol-nar', 'embers-of-muaat'].map(card), assigned, kingIds: kings.slice(0, 6).map((k) => k.id) })
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': game })
  const priority = async () => within(await screen.findByRole('radiogroup', { name: 'Priority number' }))
  await user.click(await screen.findByRole('button', { name: 'Change choices' }))
  await user.click((await priority()).getByRole('radio', { name: /Muaat/ }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /^Use for/ }))
  await user.click(await screen.findByRole('button', { name: 'Cancel' }))
  await user.click(await screen.findByRole('button', { name: 'Change choices' }))
  expect(((await priority()).getByRole('radio', { name: /Letnev/ }) as HTMLInputElement).checked).toBe(true)
  expect(calls.some((c) => c.method === 'PUT')).toBe(false)
})

it('keeps a card in the splice', async () => {
  const hand = ['mitosis', 'star-forge', 'exotrireme', 'silver-genome']
  const game = twilight('splice', { splice: { hand, kept: [] } })
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': { ...game, stage: 'ready' }, 'POST /api/games/g1/twilight/splice/keeps': game })
  await user.click(await screen.findByRole('radio', { name: /Star Forge/ }))
  await user.click(screen.getByRole('button', { name: 'Keep Star Forge' }))
  await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ card: 'star-forge', held: 0 }))
})

it('sends starting cards with a technology in place of a card', async () => {
  const kept = ['mitosis', 'star-forge', 'versatile', 'exotrireme', 'dawncrusher', 'silver-genome', 'swarm-genome'].map(card)
  const game = { ...twilight('starting', { splice: { hand: null, kept } }), stage: 'ready' as const }
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': game, 'PUT /api/games/g1/twilight/starting': game })
  for (const name of [/Mitosis/, /Star Forge/, /Exotrireme/, /Wavelength/]) await user.click(await screen.findByRole('checkbox', { name }))
  await user.click(screen.getByRole('button', { name: 'Submit starting cards' }))
  await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ cards: ['mitosis', 'star-forge', 'exotrireme', 'wavelength'] }))
})

it('lets the organiser start the game from the splice, with one start button', async () => {
  const game = { ...twilight('splice', { splice: { hand: null, kept: [] } }), stage: 'ready' as const, speakerPlayerId: 'p1', isOrganiser: true }
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': game, 'POST /api/games/g1/play/start': game })
  await user.click(await screen.findByRole('button', { name: 'Start game' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Start game' }))
  await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ victoryPoints: 10 }))
})

it('starts the inaugural splice for the organiser', async () => {
  const game = { ...twilight('map', {}), stage: 'ready' as const, isOrganiser: true }
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': game, 'POST /api/games/g1/twilight/splice': game })
  await user.click(await screen.findByRole('button', { name: 'Start inaugural splice' }))
  await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path.endsWith('/twilight/splice'))).toBe(true))
})

it('restarts the inaugural splice after the organiser confirms', async () => {
  const game = { ...twilight('splice', { splice: { hand: null, kept: [] } }), stage: 'ready' as const, isOrganiser: true }
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': game, 'POST /api/games/g1/twilight/splice/restart': game })
  await user.click(await screen.findByRole('button', { name: 'Restart inaugural splice' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Restart inaugural splice' }))
  await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path.endsWith('/twilight/splice/restart'))).toBe(true))
})
