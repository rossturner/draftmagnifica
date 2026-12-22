import { describe, expect, it } from 'vitest'
import type { Game, MiltyPickInput } from '../../worker/draft/model.ts'
import { mapOf } from '../../worker/draft/map.ts'
import { viewGame } from '../../worker/draft/view.ts'
import { addPlayer, startDraft } from '../../worker/draft/game.ts'
import { miltySeat, pickMilty, pickTurn, takeBackPick } from '../../worker/milty/draft.ts'
import { usualRules } from '../../worker/milty/rules.ts'
import { sliceKeys } from '../../worker/milty/styles.ts'
import { kings } from '../../worker/twilight/cards.ts'
import { keepReference, keptBy } from '../../worker/twilight/draft.ts'
import { as, assignAll, catalogue, failure, organiser, seeded, twilight } from './support.ts'

const milty = { style: 'milty' as const, sliceCount: 7, poolSize: 9, bans: false, source: 'random' as const, orderMode: 'random' as const, rules: usualRules }
const begun = (packCount: number | null = null) => startDraft(twilight(6, { setup: 'milty', milty, twilight: { dealing: 'even', packCount } }), catalogue, seeded(4))
const pick = (game: Game, input: MiltyPickInput) => { const turn = pickTurn(game)!; return pickMilty(game, as(turn.playerId), turn.position, input, catalogue, seeded(6)) }

function pickAll(game: Game): Game {
  for (let turn = pickTurn(game); turn && turn.position < 18; turn = pickTurn(game)) {
    const { position } = turn
    const [round, i] = [Math.floor(position / 6), position % 6]
    game = pick(game, round === 0 ? { kind: 'slice', slice: i } : round === 1 ? { kind: 'pack', pack: i } : { kind: 'king', kingId: kings[i]!.id })
  }
  return game
}

describe('Twilight’s Fall Milty', () => {
  it('picks a slice, a pack and a King, never a faction or a seat', () => {
    const game = begun(8)
    expect(game.twilightState!.hands).toHaveLength(8)
    expect(failure(() => pick(game, { kind: 'seat', seat: 0 })).code).toBe('conflict')
    expect(viewGame(game, as(game.players[0]!.id), catalogue).twilight!.packs).toHaveLength(8)
  })

  it('seats players by priority number after the draft, with each slice in front of its owner', () => {
    const picked = pickAll(begun())
    expect(picked.stage).toBe('picking')
    expect(picked.players.every((p) => miltySeat(picked, p.id) === null)).toBe(true)
    const pack = picked.draftState!.picks.find((p) => p.kind === 'pack')!
    expect(keptBy(picked, pack.playerId)).toEqual(picked.twilightState!.hands[pack.kind === 'pack' ? pack.pack : -1])
    const game = assignAll(picked)
    expect(game.stage).toBe('ready')
    for (const p of game.players) {
      const slice = game.draftState!.picks.find((x) => x.playerId === p.id && x.kind === 'slice')!
      const king = game.draftState!.picks.find((x) => x.playerId === p.id && x.kind === 'king')!
      const tiles = mapOf(game).tiles
      expect(sliceKeys('milty', 6, p.seat - 1).map((key) => tiles[key])).toEqual(game.draftState!.slices[slice.kind === 'slice' ? slice.slice : -1])
      expect(p.result!.kingId).toBe(king.kind === 'king' ? king.kingId : '')
    }
  })

  it('lets the last pick be taken back until someone has assigned their cards', () => {
    const game = pickAll(begun())
    const last = game.draftState!.picks.findLast((p) => p.madeBy !== 'site')!
    expect(pickTurn(takeBackPick(game, as(last.playerId), game.draftState!.picks.length))).not.toBeNull()
    const [first] = game.players as [Game['players'][number]]
    const [priority, home, units] = keptBy(game, first.id) as [string, string, string]
    const assigned = { ...game, twilightState: { ...game.twilightState!, assignments: { [first.id]: { priority, home, units } } } }
    expect(failure(() => takeBackPick(assigned, organiser, game.draftState!.picks.length)).code).toBe('conflict')
  })

  it('raises an explicit pack count with the players', () => {
    const four = twilight(4, { setup: 'milty', milty, twilight: { dealing: 'even', packCount: 4 } })
    expect(addPlayer(four, 'Zoe', catalogue, seeded(1)).twilight!.packCount).toBe(5)
  })

  it('never takes single cards in a pack draft', () => {
    const game = begun()
    expect(failure(() => keepReference(game, as(game.players[0]!.id), { card: game.twilightState!.hands[0]![0]!, held: 0 })).code).toBe('conflict')
  })
})
