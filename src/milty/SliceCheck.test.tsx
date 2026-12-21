import { screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { usualRules } from '../../worker/milty/rules.ts'
import { usualRulesFor } from '../../worker/milty/styles.ts'
import { names, organiser, player, view } from '../test/fixtures.ts'
import { renderAt } from '../test/render.tsx'

const slices = [['26', '41', '69', '77', '30'], ['64', '43', '27', '67', '59'], ['65', '44', '28', '68', '60'], ['66', '45', '29', '39', '61'], ['72', '46', '31', '40', '62'], ['73', '47', '32', '42', '63'], ['74', '48', '33', '49', '19']]
const checking = view({
  isOrganiser: true,
  setup: 'milty', stage: 'setting_up', expansionIds: ['pok', 'te'],
  players: names.map((name, i) => player(`p${i + 1}`, name)),
  milty: { style: 'milty', sliceCount: 7, poolSize: 9, bans: false, source: 'random', orderMode: 'random', rules: usualRules, slices, fixed: {}, pool: [], order: [], picks: [], turn: null, canTakeBack: false },
})

it('rerolls the chosen slice', async () => {
  const { user, calls } = renderAt('/game/g1', { ...organiser, 'GET /api/games/g1': checking, 'POST /api/games/g1/milty/reroll': checking })
  const card = await screen.findByRole('region', { name: 'Slice C' })
  await user.click(within(card).getByRole('button', { name: 'Reroll slice' }))
  await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ slice: 2 }))
})

const eqSlices = slices.map((s) => [s[0]!, s[1]!, s[2]!, s[4]!])
const eqChecking = view({
  isOrganiser: true,
  setup: 'milty', stage: 'setting_up', expansionIds: ['pok', 'te'],
  players: names.map((name, i) => player(`p${i + 1}`, name)),
  milty: { style: 'eq', sliceCount: 7, poolSize: 9, bans: false, source: 'random', orderMode: 'random', rules: usualRulesFor.eq, slices: eqSlices, fixed: { '1,-2': '77' }, pool: [], order: [], picks: [], turn: null, canTakeBack: false },
})

it('rerolls the shared systems from the slice check', async () => {
  const { user, calls } = renderAt('/game/g1', { ...organiser, 'GET /api/games/g1': eqChecking, 'POST /api/games/g1/milty/shared': eqChecking })
  await user.click(await screen.findByRole('button', { name: 'Reroll the shared systems' }))
  await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === '/api/games/g1/milty/shared')).toBe(true))
})
