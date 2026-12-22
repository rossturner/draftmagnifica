import { FactionIcon } from '../factions/FactionIcon.tsx'
import { KingIcon } from '../twilight/KingIcon.tsx'
import type { Game, GamePlayer } from './model.ts'

export function ResultIcon({ game, player, size }: { game: Game; player: GamePlayer; size: number }) {
  const { kingId, factionId } = player.result ?? {}
  if (kingId) return <KingIcon kingId={kingId} size={size} expansionIds={game.expansionIds} />
  return factionId ? <FactionIcon factionId={factionId} size={size} /> : null
}
