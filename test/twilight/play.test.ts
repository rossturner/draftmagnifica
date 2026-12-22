import { expect, it } from 'vitest'
import type { Game } from '../../worker/draft/model.ts'
import { startPlay, undoRecord } from '../../worker/play/actions.ts'
import { strategyCardsFor } from '../../worker/play/cards.ts'
import { nextChooser, turnOrder } from '../../worker/play/state.ts'
import { viewPlay } from '../../worker/play/view.ts'
import { settleMap } from '../../worker/draft/map.ts'
import { viewGame } from '../../worker/draft/view.ts'
import { chooseStarting, settleTwilight } from '../../worker/twilight/splice.ts'
import { as, assignAll, begun, catalogue, failure, keepAll, organiser, seeded } from './support.ts'
import { four, spliceAll } from './splicing.ts'
import { act, next, seat, started, state } from '../play/support.ts'

const start = { speakerPlayerId: null, victoryPoints: 10 }
const stamp = (n: number) => ({ requestId: `start-${n}`, at: '2027-01-23T12:00:00.000Z' })

it('lets only the organiser start before the splice is finished, shows no choices, and keeps them for an undo', () => {
  let game = spliceAll(settleTwilight(assignAll(keepAll(begun(6, { systemMode: 'table' }))), seeded(8)))
  const [a, b] = game.players.map((p) => p.id) as [string, string]
  const chosen = four(game, a)
  game = chooseStarting(game, as(a), chosen)
  expect(failure(() => startPlay(game, as(b), start, stamp(1))).code).toBe('forbidden')
  const playing = startPlay(game, organiser, start, stamp(1))
  expect(chosen.some((card) => JSON.stringify(viewGame(playing, as(b), catalogue)).includes(`"${card}"`))).toBe(false)
  expect(failure(() => chooseStarting(playing, as(b), four(game, b))).code).toBe('conflict')
  const undone = undoRecord(playing, organiser, playing.playCounter)
  expect(undone.twilightState!.starting[a]).toEqual(chosen)
  expect(chooseStarting(undone, as(b), four(game, b)).twilightState!.starting[b]).toHaveLength(4)
})

it('deals the splice when undoing a start that closed the map before it', () => {
  const game = settleTwilight(settleMap(assignAll(keepAll(begun(6, { systemMode: 'players', speakerMode: 'random' }))), seeded(9)), seeded(8))
  expect(game.twilightState!.splice).toBeNull()
  const playing = startPlay(game, organiser, start, stamp(2))
  expect(playing.twilightState!.splice).toBeNull()
  const undone = settleTwilight(undoRecord(playing, organiser, playing.playCounter), seeded(8))
  expect(undone.twilightState!.splice).not.toBeNull()
})

function playing(): Game {
  let game = spliceAll(settleTwilight(assignAll(keepAll(begun(6, { systemMode: 'table' }))), seeded(8)))
  for (const { id } of game.players) game = chooseStarting(game, as(id), four(game, id))
  return startPlay(game, organiser, start, stamp(3))
}

function chooseAll(game: Game): Game {
  for (const card of strategyCardsFor(6, 'twilight').slice(0, 6)) game = act(game, { kind: 'choose', card, chooser: nextChooser(game, state(game))! })
  return game
}

it('starts with the drawn objectives and starting cards, which undo cannot remove', () => {
  const base = playing()
  const recorded = act(base, { kind: 'tyrant', playerId: seat(base, 1) })
  const game = undoRecord(recorded, organiser, recorded.playCounter)
  expect(state(game).tyrant).toBeNull()
  expect(state(game).objectives.map((o) => o.id)).toEqual(game.twilightState!.objectives)
  expect(state(game).held).toEqual(game.twilightState!.starting)
})

it('reveals the drawn objectives after an early start but none of the starting cards', () => {
  let game = spliceAll(settleTwilight(assignAll(keepAll(begun(6, { systemMode: 'table' }))), seeded(8)))
  game = chooseStarting(game, as(game.players[0]!.id), four(game, game.players[0]!.id))
  const early = startPlay(game, organiser, start, stamp(4))
  expect(state(early).objectives.map((o) => o.id)).toEqual(game.twilightState!.objectives)
  expect(Object.values(state(early).held).flat()).toEqual([])
})

it('holds a benediction phase only when there is a tyrant, whatever the custodians token', () => {
  let game = playing()
  game = act(game, { kind: 'points', source: 'custodians', players: [{ playerId: seat(game, 2), points: 1 }] })
  game = next(next(next(chooseAll(game))))
  expect(state(game)).toMatchObject({ round: 2, phase: 'strategy' })
  game = act(game, { kind: 'tyrant', playerId: seat(game, 4) })
  game = next(next(next(chooseAll(game))))
  expect(state(game)).toMatchObject({ round: 2, phase: 'benediction', tyrant: seat(game, 4) })
  expect(state(next(game))).toMatchObject({ round: 3, phase: 'strategy', tyrant: seat(game, 4) })
})

it('keeps Censure until the next status phase ends, in whichever phase it was resolved', () => {
  const censured = (game: Game) => viewPlay(game)!.edicts.find((e) => e.id === 'censure')!.active
  let game = next(chooseAll(playing()))
  expect(failure(() => act(game, { kind: 'edict', edict: 'censure' })).code).toBe('invalid')
  game = act(game, { kind: 'edict', edict: 'censure', playerId: seat(game, 3), extra: true })
  game = next(game)
  expect(censured(game)).toBe(true)
  const after = next(game)
  expect(censured(after)).toBe(false)
  expect(censured(act(after, { kind: 'previous', counter: after.playCounter }))).toBe(true)
})

it('replaces the edict of the benediction phase in one record, so one undo brings the first back', () => {
  const base = playing()
  let game = act(base, { kind: 'tyrant', playerId: seat(base, 1) })
  game = next(next(next(chooseAll(game))))
  game = act(game, { kind: 'edict', edict: 'foretell' })
  const first = state(game).edicts[0]!
  game = act(game, { kind: 'edict', edict: 'bless', replaces: first.position })
  expect(state(game).edicts.map((e) => e.id)).toEqual(['bless'])
  const undone = undoRecord(game, organiser, game.playCounter)
  expect(state(undone).edicts.map((e) => e.id)).toEqual(['foretell'])
})

it('gives the 0 token to whoever holds Telepathic', () => {
  const base = playing()
  const holder = seat(base, 5)
  const starting = Object.fromEntries(Object.entries(base.twilightState!.starting).map(([id, cards]) => [id, cards.filter((c) => c !== 'telepathic')]))
  starting[holder] = ['telepathic', 'mitosis', 'exotrireme', 'silver-genome']
  const game = next(chooseAll({ ...base, twilightState: { ...base.twilightState!, starting } }))
  expect(turnOrder(game, state(game))[0]).toMatchObject({ playerId: holder, number: 0 })
})

it('offers the mode’s points, with Aeterna more than once a round, and refuses the others', () => {
  const game = playing()
  const point = (source: string, n: number, more = {}) => ({ kind: 'points' as const, source, players: [{ playerId: seat(game, n), points: 1 }], ...more })
  const twice = act(act(game, point('aeterna', 1)), point('aeterna', 2))
  expect(state(twice).points.filter((p) => p.source === 'aeterna')).toHaveLength(2)
  expect(failure(() => act(game, point('imperial', 1))).code).toBe('invalid')
  expect(failure(() => act(game, { kind: 'law', law: 'shared-research' })).code).toBe('invalid')
})

function inBenediction(): Game {
  const base = playing()
  return next(next(next(chooseAll(act(base, { kind: 'tyrant', playerId: seat(base, 1) })))))
}

it.each([['the tyrant first', true], ['the extra edict first', false]])('keeps an extra edict apart from the tyrant’s, with %s', (_, tyrantFirst) => {
  let game = inBenediction()
  const record = (action: Parameters<typeof act>[1]) => (game = act(game, action))
  if (tyrantFirst) record({ kind: 'edict', edict: 'bless' })
  record({ kind: 'edict', edict: 'foretell', extra: true })
  if (!tyrantFirst) record({ kind: 'edict', edict: 'bless' })
  const tyrants = () => state(game).edicts.filter((e) => !e.extra)
  expect(tyrants().map((e) => e.id)).toEqual(['bless'])
  record({ kind: 'edict', edict: 'arise', replaces: tyrants()[0]!.position })
  expect(Object.fromEntries(state(game).edicts.map((e) => [e.id, e.extra]))).toEqual({ foretell: true, arise: false })
})

it('refuses a second edict from the tyrant, and an extra one recorded a moment ago unless confirmed', () => {
  let game = act(inBenediction(), { kind: 'edict', edict: 'bless' })
  expect(failure(() => act(game, { kind: 'edict', edict: 'arise' })).code).toBe('conflict')
  game = act(game, { kind: 'edict', edict: 'foretell', extra: true })
  expect(failure(() => act(game, { kind: 'edict', edict: 'foretell', extra: true }))).toMatchObject({ code: 'conflict', field: 'again' })
  expect(state(act(game, { kind: 'edict', edict: 'foretell', extra: true, again: true })).edicts).toHaveLength(3)
})

it('removes an edict', () => {
  const game = act(inBenediction(), { kind: 'edict', edict: 'bless' })
  expect(state(act(game, { kind: 'removeEdict', position: state(game).edicts[0]!.position })).edicts).toEqual([])
})

it('refuses to replace the tyrant’s edict of an earlier round, with or without one in this phase', () => {
  let game = act(inBenediction(), { kind: 'edict', edict: 'bless' })
  const earlier = state(game).edicts[0]!.position
  game = next(next(next(chooseAll(next(game)))))
  expect(state(game)).toMatchObject({ round: 2, phase: 'benediction' })
  expect(failure(() => act(game, { kind: 'edict', edict: 'arise', replaces: earlier })).code).toBe('conflict')
  game = act(game, { kind: 'edict', edict: 'foretell' })
  expect(failure(() => act(game, { kind: 'edict', edict: 'arise', replaces: earlier })).code).toBe('conflict')
  expect(state(act(game, { kind: 'edict', edict: 'arise', replaces: state(game).edicts[1]!.position })).edicts.map((e) => e.id)).toEqual(['bless', 'arise'])
})

it('treats a correction sent after the phase has moved on as stale', () => {
  let game = act(inBenediction(), { kind: 'edict', edict: 'bless' })
  const position = state(game).edicts[0]!.position
  game = next(game)
  expect(failure(() => act(game, { kind: 'edict', edict: 'arise', replaces: position })).code).toBe('conflict')
})

it('lets the tyrant correct the edict of round 2 after going back to round 1 and playing forward again', () => {
  let game = playing()
  const previous = (g: Game) => act(g, { kind: 'previous', counter: g.playCounter })
  game = next(next(next(chooseAll(game))))
  expect(state(game)).toMatchObject({ round: 2, phase: 'strategy' })
  game = act(game, { kind: 'tyrant', playerId: seat(game, 1) })
  game = next(next(next(chooseAll(game))))
  game = act(game, { kind: 'edict', edict: 'bless' })
  for (let i = 0; i < 4; i++) game = previous(game)
  expect(state(game)).toMatchObject({ round: 1, phase: 'status' })
  game = next(game)
  while (state(game).round === 1 || state(game).phase !== 'benediction') game = state(game).phase === 'strategy' ? next(chooseAll(game)) : next(game)
  expect(state(game)).toMatchObject({ round: 2, phase: 'benediction' })
  const bless = state(game).edicts[0]!
  expect(state(act(game, { kind: 'edict', edict: 'arise', replaces: bless.position })).edicts.map((e) => e.id)).toEqual(['arise'])
})

it('refuses an edict sent from the benediction panel once another phase has started', () => {
  let game = inBenediction()
  game = next(game)
  expect(failure(() => act(game, { kind: 'edict', edict: 'bless' })).code).toBe('conflict')
  expect(state(act(game, { kind: 'edict', edict: 'bless', extra: true })).edicts.map((e) => e.extra)).toEqual([true])
})

it('moves a card from its holder, replaces an upgrade of the same unit, and puts both back when undone', () => {
  const base = playing()
  const [a, b] = [seat(base, 1), seat(base, 2)]
  const starting = { ...base.twilightState!.starting, [a]: ['mitosis', 'star-forge', 'exotrireme', 'silver-genome'], [b]: ['versatile', 'stymie', 'dawncrusher', 'swarm-genome'] }
  const game = { ...base, twilightState: { ...base.twilightState!, starting } }
  const after = act(game, { kind: 'gainCard', card: 'dawncrusher', playerId: a })
  expect(state(after).held[a]).toEqual(['mitosis', 'star-forge', 'silver-genome', 'dawncrusher'])
  expect(viewPlay(after)!.history.at(-1)).toMatchObject({ card: 'dawncrusher', fromCard: 'exotrireme' })
  expect(state(after).held[b]).toEqual(['versatile', 'stymie', 'swarm-genome'])
  expect(state(undoRecord(after, organiser, after.playCounter)).held).toEqual(state(game).held)
})

it('lets each player have their own faction technologies, and several mech upgrades', () => {
  let game = playing()
  for (const n of [1, 2]) game = act(game, { kind: 'gainCard', card: 'wavelength', playerId: seat(game, n) })
  for (const card of ['eidolon-terminus', 'valefar-prime']) game = act(game, { kind: 'gainCard', card, playerId: seat(game, 1) })
  expect(state(game).held[seat(game, 1)]).toEqual(expect.arrayContaining(['wavelength', 'eidolon-terminus', 'valefar-prime']))
  expect(state(game).held[seat(game, 2)]).toContain('wavelength')
})

it('refuses a card that is not in the game', () => {
  const game = playing()
  expect(failure(() => act({ ...game, expansionIds: ['te'] }, { kind: 'gainCard', card: 'fabrication', playerId: seat(game, 1) })).code).toBe('invalid')
})

it('takes a card from one player only, ignores what has no effect, and refuses both in a standard game', () => {
  const game = playing()
  const [a, b] = [seat(game, 1), seat(game, 2)]
  const card = state(game).held[a]![0]!
  const lost = act(game, { kind: 'loseCard', card, playerId: a })
  expect(state(lost).held[a]).not.toContain(card)
  expect(act(lost, { kind: 'loseCard', card, playerId: a })).toBe(lost)
  expect(act(game, { kind: 'gainCard', card, playerId: a })).toBe(game)
  expect(act(game, { kind: 'loseCard', card, playerId: b })).toBe(game)
  const standard = started()
  expect(failure(() => act(standard, { kind: 'gainCard', card, playerId: seat(standard, 1) })).code).toBe('invalid')
})

it('moves the 0 token with Telepathic when it is gained, lost or moved', () => {
  const base = playing()
  const [a, b] = [seat(base, 1), seat(base, 2)]
  const starting = Object.fromEntries(Object.entries(base.twilightState!.starting).map(([id, cards]) => [id, cards.filter((c) => c !== 'telepathic')]))
  const game = next(chooseAll({ ...base, twilightState: { ...base.twilightState!, starting: { ...starting, [a]: ['telepathic', ...starting[a]!] } } }))
  const first = (g: Game) => turnOrder(g, state(g))[0]!.playerId
  expect(first(game)).toBe(a)
  const moved = act(game, { kind: 'gainCard', card: 'telepathic', playerId: b })
  expect(first(moved)).toBe(b)
  expect(first(act(moved, { kind: 'loseCard', card: 'telepathic', playerId: b }))).not.toBe(b)
})

it('lets a player lose a card that the game no longer knows, but not gain one', () => {
  const base = playing()
  const a = seat(base, 1)
  const starting = { ...base.twilightState!.starting, [a]: ['gone-card', ...base.twilightState!.starting[a]!] }
  const game = { ...base, twilightState: { ...base.twilightState!, starting } }
  expect(state(act(game, { kind: 'loseCard', card: 'gone-card', playerId: a })).held[a]).not.toContain('gone-card')
  expect(failure(() => act(game, { kind: 'gainCard', card: 'gone-card', playerId: seat(game, 2) })).code).toBe('invalid')
})
