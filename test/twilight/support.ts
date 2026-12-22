import { createGame, startDraft } from '../../worker/draft/game.ts'
import type { Game, Settings } from '../../worker/draft/model.ts'
import { kings } from '../../worker/twilight/cards.ts'
import { assignCards, keepReference, keptBy, referenceTable } from '../../worker/twilight/draft.ts'
import { passing } from '../../worker/twilight/passing.ts'
import { as, catalogue, seeded, settings } from '../draft/support.ts'

export * from '../draft/support.ts'

export function twilight(count = 6, changes: Partial<Settings> = {}): Game {
  const input = { ...settings, expansionIds: ['pok', 'te'], mode: 'twilight' as const, twilight: { dealing: 'random' as const, packCount: null }, ...changes, title: 'Test', plannedDate: null, note: '', playerNames: Array.from({ length: count }, (_, i) => `Player ${i + 1}`) }
  return createGame(input, 'organiser', '2026-01-01T00:00:00.000Z', catalogue, seeded(3))
}

export const begun = (count = 6, changes: Partial<Settings> = {}, seed = 5) => startDraft(twilight(count, changes), catalogue, seeded(seed))

export function keepAll(game: Game): Game {
  for (;;) {
    const now = passing(referenceTable(game), game.twilightState!.keeps)
    const playerId = now.choosing[0]
    if (!playerId) return game
    game = keepReference(game, as(playerId), { card: now.handOf(playerId)![0]!, held: now.keptBy(playerId).length })
  }
}

export const kingIds = kings.map((k) => k.id)

export function assignAll(game: Game, seed = 7): Game {
  for (const { id } of game.players) {
    const [priority, home, units] = keptBy(game, id) as [string, string, string]
    game = assignCards(game, as(id), { priority, home, units }, game.setup === 'milty' ? [] : kingIds, seeded(seed))
  }
  return game
}
