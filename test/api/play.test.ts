import { describe, expect, it, vi } from 'vitest'
import type { GameView } from '../../worker/draft/view.ts'
import { env } from '../support.ts'
import { Browser } from './browser.ts'
import { setUp } from './game-setup.ts'

async function playing() {
  const game = await setUp({ method: 'assigned', speakerMode: 'random', playerNames: ['Hannah', 'Marcus', 'Priya', 'Rachel', 'Thomas'] })
  const factions = ['naalu-collective', 'federation-of-sol', 'xxcha-kingdom', 'emirates-of-hacan', 'titans-of-ul']
  await game.organiser.ok('POST', `${game.path}/start`)
  for (const [i, p] of game.players.entries()) await game.organiser.ok('PUT', `${p.path}/faction`, { factionId: factions[i] })
  await game.organiser.ok('POST', `${game.path}/confirm`)
  const view = await game.players[0]!.browser.ok<GameView>('POST', `${game.path}/play/start`, { requestId: 'start', speakerPlayerId: game.players[0]!.id, victoryPoints: 10, cardsEach: 2 })
  return { ...game, view }
}
const record = (browser: Browser, path: string, action: object, requestId = crypto.randomUUID()) => browser.ok<GameView>('POST', `${path}/play/records`, { requestId, action })

describe('recording a game in play', () => {
  it('records a whole round and undoes the last record', async () => {
    const { path, players, view } = await playing()
    let latest = view
    for (let chooser = latest.play!.chooser; chooser; chooser = latest.play!.chooser) {
      const card = latest.play!.cards.find((c) => !c.holder)!.id
      latest = await record(players[0]!.browser, path, { kind: 'choose', card, chooser })
    }
    latest = await record(players[1]!.browser, path, { kind: 'next', counter: latest.play!.counter })
    expect(latest.play!.phase).toBe('action')
    const undone = await players[2]!.browser.ok<GameView>('DELETE', `${path}/play/records/last`, { counter: latest.play!.counter })
    expect(undone.play!.phase).toBe('strategy')
  })

  it('ends one turn when two people end the same turn', async () => {
    const { path, players, view } = await playing()
    let latest = view
    for (let chooser = latest.play!.chooser; chooser; chooser = latest.play!.chooser) latest = await record(players[0]!.browser, path, { kind: 'choose', card: latest.play!.cards.find((c) => !c.holder)!.id, chooser })
    latest = await record(players[0]!.browser, path, { kind: 'next', counter: latest.play!.counter })
    const acting = latest.play!.acting!
    const save = env.DB.batch.bind(env.DB)
    let first: GameView | undefined
    const batch = vi.spyOn(env.DB, 'batch').mockImplementationOnce(async (statements) => {
      first = await record(players[1]!.browser, path, { kind: 'endTurn', playerId: acting })
      return save(statements) as never
    })
    const second = await players[2]!.browser.send('POST', `${path}/play/records`, { requestId: 'b', action: { kind: 'endTurn', playerId: acting } }).finally(() => batch.mockRestore())
    expect(first!.play!.acting).not.toBe(acting)
    expect(second.status).toBe(409)
  })

  it('does not record a repeated request twice', async () => {
    const { path, players } = await playing()
    const action = { kind: 'points', source: 'imperial', players: [{ playerId: players[1]!.id, points: 1 }] }
    await record(players[0]!.browser, path, action, 'same')
    const again = await record(players[0]!.browser, path, action, 'same')
    expect(again.play!.totals[players[1]!.id]).toBe(1)
  })

  it('shows the shared screen to anyone with the game, without anything hidden', async () => {
    const { path, organiser } = await playing()
    const screen = await new Browser().ok<{ started: boolean; play: object }>('GET', `${path}/screen`)
    expect(screen.started).toBe(true)
    expect(JSON.stringify(screen)).not.toMatch(/history|note|key=/)
    const { games } = await organiser.ok<{ games: { playRound: number | null }[] }>('GET', '/games')
    expect(games[0]!.playRound).toBe(1)
  })
})
