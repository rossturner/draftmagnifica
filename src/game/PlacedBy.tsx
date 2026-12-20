import { copy } from '../copy.ts'
import { recordOf } from './gameMap.ts'
import type { Game } from './model.ts'
import { PlayerSentence } from './PlayerName.tsx'

const words = copy.game.map.record

export function PlacedBy({ game, record }: { game: Game; record: NonNullable<ReturnType<typeof recordOf>> }) {
  const { how, placement } = record
  if (how === 'changed') return words.changed
  return <PlayerSentence say={words[how]} game={game} playerId={placement.playerId} name={placement.name} />
}
