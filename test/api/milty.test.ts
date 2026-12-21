import { describe, expect, it } from 'vitest'
import type { GameView } from '../../worker/draft/view.ts'
import { usualRules } from '../../worker/milty/rules.ts'
import { usualRulesFor } from '../../worker/milty/styles.ts'
import { setUp } from './game-setup.ts'

const miltyGame = { expansionIds: ['pok', 'te'], method: 'ban_rank', seatMode: 'random', colourMode: 'faction', speakerMode: 'random', setup: 'milty', milty: { sliceCount: 7, poolSize: 9, bans: false, source: 'random', orderMode: 'random', rules: usualRules }, playerNames: ['Hannah', 'Marcus', 'Priya', 'Rachel', 'Thomas', 'Georgia'] }

describe('a Milty draft', () => {
  it('lets the player whose turn it is pick, refuses another player, and lets the organiser undo', async () => {
    const game = await setUp(miltyGame)
    const view = await game.organiser.ok<GameView>('POST', `${game.path}/start`)
    const turn = view.milty!.turn!
    const mine = game.players.find((p) => p.id === turn.playerId)!
    const other = game.players.find((p) => p.id !== turn.playerId)!
    expect((await other.browser.send('POST', `${game.path}/milty/picks`, { position: 0, pick: { kind: 'seat', seat: 0 } })).status).toBe(409)
    const picked = await mine.browser.ok<GameView>('POST', `${game.path}/milty/picks`, { position: 0, pick: { kind: 'seat', seat: 0 } })
    expect(picked.milty!.picks).toHaveLength(1)
    const undone = await game.organiser.ok<GameView>('POST', `${game.path}/milty/picks/undo`, { position: 1 })
    expect(undone.milty!.picks).toHaveLength(0)
    expect((await game.organiser.ok<GameView>('GET', game.path)).milty!.picks).toHaveLength(0)
  })

  it('does not send the slices to players before the draft starts', async () => {
    const game = await setUp(miltyGame)
    const seen = await game.players[0]!.browser.ok<GameView>('GET', game.path)
    expect(seen.milty!.slices).toEqual([])
  })

  it('stores an EQ game’s style, slices and fixed systems and gives them back unchanged', async () => {
    const game = await setUp({ ...miltyGame, milty: { ...miltyGame.milty, style: 'eq', rules: usualRulesFor.eq } })
    const first = await game.organiser.ok<GameView>('GET', game.path)
    expect(first.milty!.style).toBe('eq')
    expect(first.milty!.slices.every((s) => s.length === 4)).toBe(true)
    const shared = await game.organiser.ok<GameView>('POST', `${game.path}/milty/shared`, {})
    expect(shared.milty!.slices).toEqual(first.milty!.slices)
    expect((await game.organiser.ok<GameView>('GET', game.path)).milty!.fixed).toEqual(shared.milty!.fixed)
  })
})
