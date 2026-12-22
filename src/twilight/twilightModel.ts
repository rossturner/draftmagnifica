import { cardById, type GameCard, STARTING_CARDS, STARTING_LIMITS } from '../../worker/twilight/cards.ts'
import { copy } from '../copy.ts'

export type Part = 'priority' | 'home' | 'units'
export type Parts = Partial<Record<Part, string>>

export const usedFor = (parts: Parts, card: string): Part | null => (Object.keys(parts) as Part[]).find((part) => parts[part] === card) ?? null

export function choosePart(parts: Parts, part: Part, card: string): Parts {
  const { [part]: _replaced, ...others } = parts
  const kept = Object.fromEntries(Object.entries(others).filter(([, held]) => held !== card))
  return { ...kept, [part]: card }
}

export const kingIcon = (kingId: string) => `/kings/${kingId}.png`

export const unitName = (unit: string, count: number) => copy.twilight.units[unit]?.[count === 1 ? 0 : 1] ?? unit

export const unitsText = (units: readonly { unit: string; count: number }[]) => units.map(({ unit, count }) => `${count} ${unitName(unit, count)}`).join(', ')

type Unit = { cost: number | null; produces: number; combat: number | null; combatDice: number; move: number | null; capacity: number | null; abilities: readonly string[] }

export function unitStats(unit: Unit): string {
  const t = copy.twilight.stats
  const numbers = [
    ...(unit.cost === null ? [] : [unit.produces > 1 ? t.costFor(unit.cost, unit.produces) : `${t.cost} ${unit.cost}`]),
    ...(unit.combat === null ? [] : [`${t.combat} ${unit.combat}${unit.combatDice > 1 ? ` (x${unit.combatDice})` : ''}`]),
    ...(unit.move === null ? [] : [`${t.move} ${unit.move}`]),
    ...(unit.capacity === null ? [] : [`${t.capacity} ${unit.capacity}`]),
  ]
  return [numbers.join(', '), ...unit.abilities].filter(Boolean).join('. ')
}

const dots: Record<string, string> = { blue: '#4AA3FF', green: '#4CC36B', red: '#F0605A', yellow: '#F2C230' }

export function cardMeta(card: GameCard, origin: (id: string) => string): { dot: string | null; parts: string[] } {
  const t = copy.twilight.cards
  const label = card.colour ? (t.colours[card.colour] ?? card.colour) : card.unit ? unitName(card.unit, 1) : ''
  return { dot: card.colour ? (dots[card.colour] ?? null) : null, parts: [label, card.stats ? unitStats(card.stats) : '', card.origin ? t.from(origin(card.origin)) : ''].filter(Boolean) }
}

export function cardLine(card: GameCard, origin: (id: string) => string): { dot: string | null; text: string } {
  const { dot, parts } = cardMeta(card, origin)
  return { dot, text: [copy.twilight.cards.kind[card.type], ...parts].join(copy.symbols.separator) }
}

export const spliceTypes = ['ability', 'upgrade', 'genome'] as const

const typeOrder: readonly string[] = [...spliceTypes, 'paradigm', 'tech']

export const typeOfCard = (card: string) => cardById.get(card)?.type

const rank = (card: string) => { const at = typeOrder.indexOf(typeOfCard(card) ?? ''); return at < 0 ? typeOrder.length : at }

export const byType = (cards: readonly string[]) => [...cards].sort((a, b) => rank(a) - rank(b))

export const countOf = (cards: readonly string[], type: string) => cards.filter((card) => typeOfCard(card) === type).length

export function toggled(cards: readonly string[], card: string): string[] {
  if (cards.includes(card)) return cards.filter((id) => id !== card)
  const single = typeOfCard(card) === 'upgrade' || typeOfCard(card) === 'genome'
  return [...cards.filter((id) => !single || typeOfCard(id) !== typeOfCard(card)), card]
}

export const startingProblem = (cards: readonly string[]): 'abilities' | 'total' | null =>
  countOf(cards, 'ability') > STARTING_LIMITS.ability ? 'abilities' : cards.length > STARTING_CARDS ? 'total' : null
