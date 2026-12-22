import type { Mode } from '../draft/model.ts'
import { edicts, strategyCards } from '../twilight/cards-data.ts'
import { lawTexts, publicObjectives, secretObjectiveList } from './cards-data.ts'
import type { Phase } from './model.ts'

export type Expansion = 'base' | 'pok' | 'te'
export interface Objective { id: string; name: string; condition: string; expansion: Expansion; stage: 1 | 2 }
export interface Law { id: string; name: string; deck: 'always' | 'withoutPok' | 'pok'; elects: boolean; point: boolean; lostOnDiscard: boolean; text: string }
export interface Source { id: string; name: string; expansion: Expansion; only?: Mode; once?: 'game' | 'round'; moves?: boolean; many?: boolean; lose?: boolean; anyAmount?: boolean; from?: boolean; described?: boolean }

const has = (expansionIds: readonly string[], expansion: Expansion) => expansion === 'base' || expansionIds.includes(expansion)

const standard = ['leadership', 'diplomacy', 'politics', 'construction', 'trade', 'warfare', 'technology', 'imperial']
export const strategyCardsFor = (players: number, mode: Mode = 'standard') => (mode === 'twilight' ? strategyCards.map((c) => c.id) : players === 9 ? [...standard.slice(0, 7), 'bureaucracy', 'imperial'] : standard)
export const afterStatus = (mode: Mode, play: { tyrant: string | null; custodiansTaken: boolean }): 'benediction' | 'agenda' | 'round' => (mode === 'twilight' ? (play.tyrant ? 'benediction' : 'round') : play.custodiansTaken ? 'agenda' : 'round')
export const phasesFor = (mode: Mode): readonly Phase[] => (mode === 'twilight' ? ['strategy', 'action', 'status', 'benediction'] : ['strategy', 'action', 'status', 'agenda'])
export const strategyCardName: Record<string, string> = { ...Object.fromEntries(strategyCards.map((c) => [c.id, c.name])), leadership: 'Leadership', diplomacy: 'Diplomacy', politics: 'Politics', construction: 'Construction', trade: 'Trade', warfare: 'Warfare', technology: 'Technology', bureaucracy: 'Bureaucracy', imperial: 'Imperial' }

export const objectives: readonly Objective[] = publicObjectives
export const secretObjectives: readonly Omit<Objective, 'stage'>[] = secretObjectiveList
export const objectivesFor = (expansionIds: readonly string[]) => objectives.filter((o) => has(expansionIds, o.expansion))

export const cardSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const law = (name: string, deck: Law['deck'], elects = false, point = false, lostOnDiscard = false, id = cardSlug(name)): Law => ({ id, name, deck, elects, point, lostOnDiscard, text: lawTexts[id] ?? '' })
export const laws: readonly Law[] = [
  law('Anti-Intellectual Revolution', 'always'),
  law('Classified Document Leaks', 'always'),
  law('Committee Formation', 'always', true),
  law('Conventions of War', 'always'),
  law('Enforced Travel Ban', 'always'),
  law('Executive Sanctions', 'always'),
  law('Fleet Regulations', 'always'),
  law('Homeland Defense Act', 'always'),
  law('Imperial Arbiter', 'always', true),
  law('Minister of Commerce', 'always', true),
  law('Minister of Exploration', 'always', true),
  law('Minister of Industry', 'always', true),
  law('Minister of Peace', 'always', true),
  law('Minister of Policy', 'always', true),
  law('Minister of Sciences', 'always', true),
  law('Minister of War', 'always', true),
  law('Prophecy of Ixth', 'always', true),
  law('Publicize Weapon Schematics', 'always'),
  law('Regulated Conscription', 'always'),
  law('Shared Research', 'always'),
  law('Wormhole Reconstruction', 'always'),
  law('Core Mining', 'withoutPok'),
  law('Demilitarized Zone', 'withoutPok'),
  law('Holy Planet of Ixth', 'withoutPok', true, true),
  law('Representative Government', 'withoutPok', false, false, false, 'representative-government-base'),
  law('Research Team: Biotic', 'withoutPok'),
  law('Research Team: Cybernetic', 'withoutPok'),
  law('Research Team: Propulsion', 'withoutPok'),
  law('Research Team: Warfare', 'withoutPok'),
  law('Senate Sanctuary', 'withoutPok'),
  law('Shard of the Throne', 'withoutPok', true, true),
  law('Terraforming Initiative', 'withoutPok'),
  law('The Crown of Emphidia', 'withoutPok', true, true),
  law('The Crown of Thalnos', 'withoutPok', true),
  law('Articles of War', 'pok'),
  law('Checks and Balances', 'pok'),
  law('Nexus Sovereignty', 'pok'),
  law('Political Censure', 'pok', true, true, true),
  law('Representative Government', 'pok'),
  law('Search Warrant', 'pok', true),
]
export const lawsFor = (expansionIds: readonly string[]) => laws.filter((l) => l.deck === 'always' || (l.deck === 'pok') === expansionIds.includes('pok'))

export const sources: readonly Source[] = [
  { id: 'custodians', name: 'Custodians token', expansion: 'base', once: 'game' },
  { id: 'aeterna', name: 'Aeterna', expansion: 'base', only: 'twilight' },
  { id: 'unravel', name: 'Unravel', expansion: 'base', only: 'twilight' },
  { id: 'imperial', name: 'Imperial', expansion: 'base', once: 'round' },
  { id: 'support', name: 'Support for the Throne', expansion: 'base', moves: true, from: true },
  { id: 'mutiny', name: 'Mutiny', expansion: 'base', many: true, lose: true },
  { id: 'seed-of-an-empire', name: 'Seed of an Empire', expansion: 'base', many: true },
  { id: 'imperial-rider', name: 'Imperial Rider', expansion: 'base' },
  { id: 'shard-of-the-throne', name: 'Shard of the Throne', expansion: 'pok', moves: true },
  { id: 'the-crown-of-emphidia', name: 'The Crown of Emphidia', expansion: 'pok' },
  { id: 'book-of-latvinia', name: 'Book of Latvinia', expansion: 'te' },
  { id: 'the-silver-flame', name: 'The Silver Flame', expansion: 'te' },
  { id: 'styx', name: 'Styx', expansion: 'te', moves: true },
  { id: 'total-war', name: 'Total War', expansion: 'te', many: true },
  { id: 'monuments-to-the-ages', name: 'Monuments to the Ages', expansion: 'te', moves: true, many: true, anyAmount: true },
  { id: 'zealous-orthodoxy', name: 'Zealous Orthodoxy', expansion: 'te', many: true },
  { id: 'other', name: 'Other', expansion: 'base', many: true, lose: true, anyAmount: true, described: true },
]
const twilightSources = new Set(['custodians', 'aeterna', 'unravel', 'shard-of-the-throne', 'the-crown-of-emphidia', 'book-of-latvinia', 'the-silver-flame', 'styx', 'other'])
export const sourcesFor = (expansionIds: readonly string[], mode: Mode = 'standard') => sources.filter((s) => has(expansionIds, s.expansion) && (mode === 'twilight' ? twilightSources.has(s.id) : !s.only))

export const objectiveById = new Map(objectives.map((o) => [o.id, o]))
export const secretById = new Map(secretObjectives.map((o) => [o.id, o]))
export const lawById = new Map(laws.map((l) => [l.id, l]))
export const sourceById = new Map(sources.map((s) => [s.id, s]))
export const edictById = new Map<string, { id: string; name: string; text: string }>(edicts.map((e) => [e.id, e]))
