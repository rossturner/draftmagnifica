import { kingById } from '../../worker/twilight/cards.ts'
import { useFactionName } from '../factions/names.ts'
import type { GamePlayer } from './model.ts'

export function useResultName() {
  const factionName = useFactionName()
  return (result: GamePlayer['result']): string | null => (result?.kingId ? (kingById.get(result.kingId)?.name ?? null) : result?.factionId ? factionName(result.factionId) : null)
}
