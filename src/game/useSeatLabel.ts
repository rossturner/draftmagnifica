import { useColourName } from '../factions/names.ts'
import { type Game, type GamePlayer, seatLabel } from './model.ts'
import { useResultName } from './useResultName.ts'

export function useSeatLabel(game: Game, player: GamePlayer) {
  const resultName = useResultName()
  const colourName = useColourName()
  const colourId = player.result?.colourId
  return seatLabel(game, player, { faction: resultName(player.result), colour: colourId ? colourName(colourId) : null })
}
