import { KELERES } from '../../worker/twilight/cards.ts'
import { copy } from '../copy.ts'
import { inSentence, shortName, useFactionName } from '../factions/names.ts'

export function useCardName() {
  const name = useFactionName()
  return (card: string) => shortName(card === KELERES ? copy.twilight.keleres : name(card))
}

export function useOrigin() {
  const name = useFactionName()
  return (origin: string) => inSentence(origin === KELERES ? copy.twilight.keleres : name(origin))
}
