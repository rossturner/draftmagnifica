import { createGame, startDraft, submitBan, submitRanking } from '../../worker/draft/game.ts'
import { type Chance, type Game, GameError, type Settings } from '../../worker/draft/model.ts'
import { catalogue, seeded, settings, unshuffled } from './fixtures.ts'

export * from './fixtures.ts'

export const organiser = { organiser: true, playerId: null }
export const as = (playerId: string) => ({ organiser: false, playerId })

export function newGame(count: number, changes: Partial<Settings> = {}, chance: Chance = seeded()): Game {
  const playerNames = Array.from({ length: count }, (_, i) => `Player ${i + 1}`)
  const input = { ...settings, ...changes, title: 'Test', plannedDate: null, note: '', playerNames }
  return createGame(input, 'organiser', '2026-01-01T00:00:00.000Z', catalogue, chance)
}

export function ranking(count: number, changes: Partial<Settings> = {}, bans: (string | null)[] = []): Game {
  let game = startDraft(newGame(count, changes), catalogue, unshuffled)
  for (const [i, p] of game.players.entries()) {
    game = submitBan(game, as(p.id), p.id, bans[i] ?? null, catalogue, seeded(50 + i))
  }
  return game
}

export function rankAll(game: Game, lists: string[][], chance: Chance = unshuffled): Game {
  for (const [i, p] of game.players.entries()) {
    game = submitRanking(game, as(p.id), p.id, lists[i]!, [], catalogue, chance)
  }
  return game
}

export const factionOf = (game: Game) => game.players.map((p) => p.result?.factionId ?? null)

export function failure(action: () => unknown): { code: string; message: string; field: string | undefined } {
  try {
    action()
  } catch (error) {
    if (error instanceof GameError) return { code: error.code, message: error.message, field: error.field }
    throw error
  }
  throw new Error('Expected a GameError.')
}
