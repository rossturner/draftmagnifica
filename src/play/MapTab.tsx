import type { Game } from '../game/model.ts'
import { MapCard } from '../game/GameMap.tsx'

export function MapTab({ game }: { game: Game }) {
  return <MapCard game={game} height={520} />
}
