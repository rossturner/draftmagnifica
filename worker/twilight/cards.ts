import { abilities, factionTechnologies, genomes, kings, paradigms, referenceCards, unitUpgrades } from './cards-data.ts'

export { kings }
export const KELERES = 'council-keleres'
export const MAX_PACKS = 10
export type King = (typeof kings)[number]
export type ReferenceCard = (typeof referenceCards)[number]
export const kingById = new Map<string, King>(kings.map((k) => [k.id, k]))
export const referenceById = new Map<string, ReferenceCard>(referenceCards.map((c) => [c.factionId, c]))
export const referenceDeck = (expansionIds: readonly string[]) => referenceCards.filter((c) => c.expansion === 'base' || expansionIds.includes(c.expansion))

export type CardType = 'ability' | 'upgrade' | 'genome' | 'paradigm' | 'tech'
export interface CardStats { cost: number | null; produces: number; combat: number | null; combatDice: number; move: number | null; capacity: number | null; abilities: readonly string[] }
export interface GameCard { id: string; type: CardType; name: string; origin: string | null; colour: string | null; unit: string | null; stats: CardStats | null; text: string; expansion: 'base' | 'pok' | 'te' }
export const SPLICE_LIMITS = { ability: 3, upgrade: 2, genome: 2 } as const
export const STARTING_LIMITS = { ability: 2, upgrade: 1, genome: 1 } as const
export const STARTING_CARDS = Object.values(STARTING_LIMITS).reduce((a, b) => a + b, 0)
export const SPLICE_CARDS = Object.values(SPLICE_LIMITS).reduce((a, b) => a + b, 0)
export const TECHNOLOGIES = ['wavelength', 'antimatter'] as const
const spoken = (type: CardType) => (c: (typeof genomes)[number] | (typeof paradigms)[number]): GameCard => ({ id: c.id, type, name: c.name, origin: c.origin, colour: null, unit: null, stats: null, text: [c.window, c.text].filter(Boolean).join('\n'), expansion: c.expansion })
const allCards: GameCard[] = [
  ...abilities.map((c) => ({ id: c.id, type: 'ability' as const, name: c.name, origin: c.origin, colour: c.colour, unit: null, stats: null, text: c.text, expansion: c.expansion })),
  ...unitUpgrades.map((c) => ({ id: c.id, type: 'upgrade' as const, name: c.name, origin: c.origin, colour: null, unit: c.unit, stats: { cost: c.cost, produces: c.produces, combat: c.combat, combatDice: c.combatDice, move: c.move, capacity: c.capacity, abilities: c.abilities }, text: c.text ?? '', expansion: c.expansion })),
  ...genomes.map(spoken('genome')),
  ...paradigms.map(spoken('paradigm')),
  ...factionTechnologies.map((c) => ({ id: c.id, type: 'tech' as const, name: c.name, origin: null, colour: null, unit: null, stats: null, text: c.text, expansion: 'base' as const })),
]
export const cardById = new Map(allCards.map((c) => [c.id, c]))
export const cardsIn = (expansionIds: readonly string[]) => allCards.filter((c) => c.expansion === 'base' || expansionIds.includes(c.expansion))
const second = new Map<string, string>(factionTechnologies.map((c) => [c.id, c.pokText]))
export const textOf = (card: GameCard, expansionIds: readonly string[]) => (second.has(card.id) && expansionIds.includes('pok') ? `${card.text}\n${second.get(card.id)}` : card.text)

export const heldByOne = (card: string): boolean => cardById.get(card)?.type !== 'tech'

export const replacedBy = (held: readonly string[], card: string): string | null => {
  const unit = cardById.get(card)?.unit
  return unit && unit !== 'mech' ? (held.find((id) => id !== card && cardById.get(id)?.unit === unit) ?? null) : null
}
