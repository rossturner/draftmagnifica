import { useCatalogue } from '../queries.ts'

export const shortName = (name: string) => name.replace(/(^|\/ )The /g, '$1')

export const inSentence = (name: string) => name.replace(/(^|\/ )The /g, '$1the ')

export function useFactionName() {
  const { data: catalogue } = useCatalogue()
  return (factionId: string) => catalogue?.factions.find((f) => f.id === factionId)?.name ?? factionId
}

export function useColourName() {
  const { data: catalogue } = useCatalogue()
  return (colourId: string) => catalogue?.colours.find((c) => c.id === colourId)?.name ?? colourId
}
