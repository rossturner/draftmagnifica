import { describe, expect, it } from 'vitest'
import { placeSystem, settleMap, turnOf } from '../../worker/draft/map.ts'
import type { Game } from '../../worker/draft/model.ts'
import { viewGame } from '../../worker/draft/view.ts'
import { cardById } from '../../worker/twilight/cards.ts'
import { chooseStarting, mapReady, restartSplice, settleTwilight, startingDone, startSplice } from '../../worker/twilight/splice.ts'
import { spliceAll, four, now, type } from './splicing.ts'
import { as, assignAll, begun, catalogue, failure, keepAll, organiser, seeded } from './support.ts'

const revealed = (changes = {}) => assignAll(keepAll(begun(6, changes)))
const spliced = (changes = {}) => settleTwilight(revealed(changes), seeded(8))
describe('when the splice is dealt', () => {
  it('waits for the last system when players place them online, and not when the map is made at the table', () => {
    expect(spliced({ systemMode: 'table' }).twilightState!.splice).not.toBeNull()
    let game = settleTwilight(settleMap(revealed({ systemMode: 'players', speakerMode: 'random' }), seeded(9)), seeded(8))
    expect(game.twilightState!.splice).toBeNull()
    for (let turn = turnOf(game); turn; turn = turnOf(game)) {
      const offer = turn.offers[0]!
      game = settleTwilight(placeSystem(game, as(turn.player.id), { position: turn.position, tile: offer.tile, key: offer.key }), seeded(8))
    }
    expect(game.twilightState!.splice).not.toBeNull()
  })

  it('waits for a full map from the organiser, who can start it anyway', () => {
    const game = settleTwilight(revealed({ systemMode: 'organiser' }), seeded(8))
    expect(mapReady(game)).toBe(false)
    expect(game.twilightState!.splice).toBeNull()
    expect(startSplice(game, seeded(8)).twilightState!.splice).not.toBeNull()
  })

  it('draws two objectives once, deals 3, 2 and 2, and leaves out cards that need Prophecy of Kings', () => {
    const game = spliced({ expansionIds: ['te'] })
    const { objectives, splice } = game.twilightState!
    expect(new Set(objectives).size).toBe(2)
    for (const hand of splice!.hands) expect(['ability', 'upgrade', 'genome'].map((t) => hand.filter((c) => type(c) === t).length)).toEqual([3, 2, 2])
    expect(splice!.hands.flat().some((c) => cardById.get(c)!.expansion === 'pok')).toBe(false)
    const again = restartSplice(game, seeded(20))
    expect(again.twilightState!.objectives).toEqual(objectives)
    expect(again.twilightState!.splice!.hands).not.toEqual(splice!.hands)
  })
})

describe('splicing', () => {
  it('passes to the right and ends with 3 abilities, 2 unit upgrades and 2 genomes each', () => {
    const begunSplice = spliced()
    const seat = (n: number) => begunSplice.players.find((p) => p.seat === n)!.id
    expect(now(begunSplice).nextAfter(seat(2))).toBe(seat(1))
    const game = spliceAll(begunSplice)
    for (const p of game.players) expect(['ability', 'upgrade', 'genome'].map((t) => now(game).keptBy(p.id).filter((c) => type(c) === t).length)).toEqual([3, 2, 2])
  })

  it('accepts four starting cards with technologies in place of any, and refuses anything else', () => {
    const game = spliceAll(spliced())
    const id = game.players[0]!.id
    const [a, b, upgrade, genome] = four(game, id) as [string, string, string, string]
    const third = now(game).keptBy(id).find((c) => type(c) === 'ability' && c !== a && c !== b)!
    for (const cards of [[a, b, upgrade, genome], [a, 'wavelength', upgrade, genome], ['wavelength', 'antimatter', upgrade, genome], [a, b, 'antimatter', 'wavelength']]) expect(chooseStarting(game, as(id), cards).twilightState!.starting[id]).toEqual(cards)
    const theirs = four(game, game.players[1]!.id)[0]!
    for (const cards of [[a, b, upgrade], [a, b, third, genome], [a, a, upgrade, genome], [theirs, b, upgrade, genome], ['wavelength', 'wavelength', upgrade, genome]]) expect(failure(() => chooseStarting(game, as(id), cards)).code).toBe('invalid')
  })

  it('shows nobody else a hand, a kept card or a choice until the last player has chosen', () => {
    let game = spliceAll(spliced())
    const [a, b] = game.players as [Game['players'][number], Game['players'][number]]
    game = chooseStarting(game, as(a.id), four(game, a.id))
    for (const actor of [organiser, as(b.id)]) {
      const seen = JSON.stringify(viewGame(game, actor, catalogue))
      for (const card of now(game).keptBy(a.id)) expect(seen).not.toContain(`"${card}"`)
    }
    for (const p of game.players) game = chooseStarting(game, as(p.id), four(game, p.id))
    expect(startingDone(game)).toBe(true)
    const after = viewGame(game, as(b.id), catalogue)
    expect(after.twilight!.starting![a.id]).toEqual(four(game, a.id))
    const unchosen = now(game).keptBy(a.id).find((c) => !four(game, a.id).includes(c))!
    expect(JSON.stringify(after)).not.toContain(`"${unchosen}"`)
    expect(failure(() => chooseStarting(game, as(a.id), four(game, a.id))).code).toBe('conflict')
  })
})
