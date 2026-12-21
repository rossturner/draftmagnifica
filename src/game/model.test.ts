import { expect, it } from 'vitest'
import { usualRules } from '../../worker/milty/rules.ts'
import { copy } from '../copy.ts'
import { names, player, view } from '../test/fixtures.ts'
import { statusOf } from './model.ts'

const milty = (stage: 'picking' | 'ready', turn: string | null) =>
  view({
    setup: 'milty', stage, method: 'assigned', systemMode: 'players', isOrganiser: false,
    me: { playerId: 'p1', ban: { factionId: null }, ranking: null, colourRanking: [], set: [], pick: null },
    players: names.map((name, i) => player(`p${i + 1}`, name, { seat: i + 1 })),
    milty: { style: 'milty', sliceCount: 7, poolSize: 9, bans: false, source: 'random', orderMode: 'random', rules: usualRules, slices: [], fixed: {}, pool: [], order: [], picks: [], turn: turn ? { playerId: turn, position: 0 } : null, canTakeBack: false },
  })

it('shows whose turn a Milty draft is on, whatever standard settings are stored', () => {
  expect(statusOf(milty('picking', 'p1')).label).toBe(copy.game.status.yourTurn)
  expect(statusOf(milty('picking', 'p2')).label).toBe(copy.game.status.waitingForOne)
})

it('shows a finished Milty draft as ready, whatever standard settings are stored', () => {
  expect(statusOf(milty('ready', null)).label).toBe(copy.game.status.ready)
})
