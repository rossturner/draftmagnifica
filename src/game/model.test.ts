import { describe, expect, it } from 'vitest'
import { usualRules } from '../../worker/milty/rules.ts'
import { copy } from '../copy.ts'
import { names, player, view } from '../test/fixtures.ts'
import { statusOf, stepsOf } from './model.ts'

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

it('shows a player with a card to choose as having a turn, whatever standard settings are stored', () => {
  const twilight = (choosing: string[], stage: 'picking' | 'ready' = 'picking', phase = 'cards') =>
    view({
      mode: 'twilight', stage, method: 'assigned', isOrganiser: false,
      me: { playerId: 'p1', ban: null, ranking: null, colourRanking: [], set: [], pick: null },
      players: names.map((name, i) => player(`p${i + 1}`, name)),
      twilight: { dealing: 'even', packCount: null, phase, choosing, keptCounts: null, submitted: [], objectives: [], packs: [], revealed: null, starting: null, me: null },
    } as never)
  expect(statusOf(twilight(['p1'])).label).toBe(copy.game.status.yourTurn)
  expect(statusOf(twilight(['p2'])).label).toBe(copy.game.status.waitingForOthers)
  for (const phase of ['splice', 'starting']) {
    expect(statusOf(twilight(['p1'], 'ready', phase)).label).toBe(copy.game.status.yourTurn)
    expect(statusOf(twilight(['p2'], 'ready', phase)).label).toBe(copy.game.status.waitingForOthers)
  }
  expect(statusOf(twilight([], 'ready', 'done')).label).toBe(copy.game.status.ready)
})

describe('a map reopened after the splice was dealt', () => {
  const reopened = (turn: string | null, phase = 'splice', choosing: string[] = []) =>
    view({
      mode: 'twilight', stage: 'ready', systemMode: 'players', isOrganiser: false,
      me: { playerId: 'p1', ban: null, ranking: null, colourRanking: [], set: [], pick: null },
      players: names.map((name, i) => player(`p${i + 1}`, name, { seat: i + 1 })),
      build: { position: 28, total: 30, turn: turn ? { playerId: turn, extra: false, twice: false } : null, placements: [] },
      twilight: { dealing: 'even', packCount: null, phase, choosing, keptCounts: null, submitted: [], objectives: [], packs: [], revealed: null, starting: null, me: null },
    } as never)

  it('counts a turn to place a system as a turn, and a splice choice beside it', () => {
    expect(statusOf(reopened('p1')).label).toBe(copy.game.status.yourTurn)
    expect(statusOf(reopened('p2', 'splice', ['p1'])).label).toBe(copy.game.status.yourTurn)
    expect(statusOf(reopened('p2')).label).not.toBe(copy.game.status.yourTurn)
  })

  it('keeps the map step open and unfinished beside the splice', () => {
    const { steps, at, also } = stepsOf(reopened('p1'))
    expect(steps[at]!.key).toBe('splice')
    expect(steps[also!]!.key).toBe('map')
    expect(stepsOf(reopened(null)).also).toBeUndefined()
  })

  it('keeps the map step open beside Game day once every starting card is chosen', () => {
    const game = reopened('p1', 'done')
    const { steps, at, also } = stepsOf(game)
    expect(steps[at]!.key).toBe('gameDay')
    expect(steps[also!]!.key).toBe('map')
    expect(statusOf(game).label).toBe(copy.game.status.yourTurn)
  })

  it('says that the map is not finished while the organiser has spaces left', () => {
    const open = { ...reopened(null, 'map'), systemMode: 'organiser', build: null } as never
    expect(statusOf(open).label).toBe(copy.game.status.mapNotFinished)
  })
})
