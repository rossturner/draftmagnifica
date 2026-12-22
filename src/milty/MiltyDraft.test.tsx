import { act, screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { usualRules } from '../../worker/milty/rules.ts'
import { names, organiser, player, view } from '../test/fixtures.ts'
import { renderAt } from '../test/render.tsx'
import { latestSocket } from '../test/socket.ts'

const slices = [['26', '41', '69', '77', '30'], ['64', '43', '27', '67', '59'], ['65', '44', '28', '68', '60'], ['66', '45', '29', '39', '61'], ['72', '46', '31', '40', '62'], ['73', '47', '32', '42', '63'], ['74', '48', '33', '49', '19']]
const order = ['p5', 'p3', 'p1', 'p6', 'p2', 'p4']
const drafting = (changes: object = {}) => view({
  setup: 'milty', stage: 'picking', expansionIds: ['pok', 'te'],
  players: names.map((name, i) => player(`p${i + 1}`, name)),
  me: { playerId: 'p5', ban: null, ranking: null, colourRanking: [], set: [], pick: null },
  factionIds: ['naalu-collective', 'federation-of-sol', 'xxcha-kingdom', 'emirates-of-hacan', 'titans-of-ul', 'nomad', 'empyrean', 'winnu', 'arborec'],
  milty: { style: 'milty', sliceCount: 7, poolSize: 9, bans: false, source: 'random', orderMode: 'random', rules: usualRules, slices, fixed: {}, pool: ['naalu-collective', 'federation-of-sol', 'xxcha-kingdom', 'emirates-of-hacan', 'titans-of-ul', 'nomad', 'empyrean', 'winnu', 'arborec'], order, picks: [], turn: { playerId: 'p5', position: 0 }, canTakeBack: false, ...changes },
})

it('takes a slice after the player confirms it', async () => {
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': drafting(), 'POST /api/games/g1/milty/picks': drafting() })
  const card = await screen.findByRole('region', { name: 'Slice B' })
  await user.click(within(card).getByRole('button', { name: 'Take slice B' }))
  const dialog = await screen.findByRole('dialog', { name: 'Take slice B?' })
  await user.click(within(dialog).getByRole('button', { name: 'Take slice B' }))
  await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ position: 0, pick: { kind: 'slice', slice: 1 } }))
})

it('takes back the last pick', async () => {
  const picked = drafting({ picks: [{ kind: 'seat', seat: 0, playerId: 'p5', madeBy: 'player' }], turn: { playerId: 'p3', position: 1 }, canTakeBack: true })
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': picked, 'POST /api/games/g1/milty/picks/undo': drafting() })
  await user.click(await screen.findByRole('button', { name: 'Take back pick' }))
  await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ position: 1 }))
})

it('sends the pick for the turn the confirmation was opened on', async () => {
  let fetched = 0
  const moved = { picks: [{ kind: 'slice', slice: 0, playerId: 'p5', madeBy: 'player' }], turn: { playerId: 'p3', position: 1 } }
  const { user, calls } = renderAt('/game/g1', { ...organiser, 'GET /api/games/g1': () => ({ ...drafting(++fetched > 1 ? moved : {}), version: fetched, isOrganiser: true, me: null }), 'POST /api/games/g1/milty/picks': drafting() })
  await user.click(await screen.findByRole('button', { name: /^Pick for/ }))
  const card = await screen.findByRole('region', { name: 'Slice B' })
  await user.click(within(card).getByRole('button', { name: 'Take slice B' }))
  const dialog = await screen.findByRole('dialog', { name: 'Take slice B?' })
  act(() => latestSocket().open())
  act(() => latestSocket().receive({ build: 'test', version: 2, kind: 'changed' }))
  await screen.findByText('Priya is choosing')
  await user.click(within(dialog).getByRole('button', { name: 'Take slice B' }))
  await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ position: 0, pick: { kind: 'slice', slice: 1 } }))
})

const twilightPicks = (changes: object = {}) => ({ ...drafting({
  pool: [], ...changes,
}), mode: 'twilight',
  twilight: { dealing: 'even', packCount: null, phase: 'picks', choosing: [], keptCounts: null, submitted: [], objectives: [], packs: [['barony-of-letnev', 'winnu', 'naalu-collective'], ['federation-of-sol', 'embers-of-muaat', 'arborec']], revealed: null, starting: null, me: null },
})

it('takes a pack of reference cards in Twilight’s Fall', async () => {
  const game = twilightPicks()
  const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': game, 'POST /api/games/g1/milty/picks': game })
  await user.click(await screen.findByRole('button', { name: 'Packs' }))
  await user.click(await screen.findByRole('button', { name: 'Take pack 2' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Take pack 2' }))
  await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ position: 0, pick: { kind: 'pack', pack: 1 } }))
})

it('offers the organiser another player’s picks only after they ask to pick for them, and for that turn only', async () => {
  const game = { ...drafting(), isOrganiser: true, me: null }
  const next = { ...drafting({ picks: [{ kind: 'slice', slice: 1, playerId: 'p5', madeBy: 'organiser' }], turn: { playerId: 'p3', position: 1 } }), version: 2, isOrganiser: true, me: null }
  const { user, calls } = renderAt('/game/g1', { ...organiser, 'GET /api/games/g1': game, 'POST /api/games/g1/milty/picks': next })
  const enter = await screen.findByRole('button', { name: /^Pick for/ })
  expect(screen.queryByRole('button', { name: /^Take/ })).toBeNull()
  await user.click(enter)
  await user.click(screen.getByRole('button', { name: 'Take slice B' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Take slice B' }))
  await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ position: 0, pick: { kind: 'slice', slice: 1 } }))
  await screen.findByRole('button', { name: 'Pick for Priya' })
  expect(screen.queryByRole('button', { name: /^Take slice/ })).toBeNull()
})
