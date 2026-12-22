import { cardById, type GameCard } from './cards.ts'

export type Extra = 'creussGate' | 'sorrow' | 'zeroToken' | 'fracture' | 'creussTokens' | 'tearTokens'
const byHome: Record<string, Extra> = { 'ghosts-of-creuss': 'creussGate', 'crimson-rebellion': 'sorrow' }
const byCard: Record<string, Extra> = { telepathic: 'zeroToken', planesplitter: 'fracture', 'ahk-syl-fier': 'creussTokens', 'dimensional-tear': 'tearTokens' }
const BASE = ['red', 'blue', 'yellow', 'purple', 'green', 'black']

export const extrasFor = (homeIds: readonly string[], starting: readonly string[]): Extra[] => [...homeIds.flatMap((id) => byHome[id] ?? []), ...starting.flatMap((id) => byCard[id] ?? [])]

export function piecesFor(players: readonly { id: string; colourId: string }[], expansionIds: readonly string[]): Record<string, string> {
  const owned = (colour: string) => expansionIds.includes('pok') || BASE.includes(colour)
  const free = BASE.filter((colour) => !players.some((p) => p.colourId === colour))
  return Object.fromEntries(players.map((p) => [p.id, owned(p.colourId) ? p.colourId : free.shift()!]))
}

export const removedCards = (expansionIds: readonly string[]): GameCard[] => (expansionIds.includes('pok') ? [] : [...cardById.values()].filter((c) => c.expansion === 'pok'))
