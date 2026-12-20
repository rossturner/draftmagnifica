import { useColourName, useFactionName } from '../factions/names.ts'
import { type Game, type GamePlayer, seatLabel } from './model.ts'

export function useSeatLabel(game: Game, player: GamePlayer) {
  const factionName = useFactionName()
  const colourName = useColourName()
  const { factionId, colourId } = player.result ?? {}
  return seatLabel(game, player, { faction: factionId ? factionName(factionId) : null, colour: colourId ? colourName(colourId) : null })
}
