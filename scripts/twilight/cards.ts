import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cardSlug, secretObjectives } from '../../worker/play/cards.ts'

type Expansion = 'base' | 'pok'
type Tech = { alias: string; name: string; types: string[]; text: string; faction?: string }
type Leader = { id: string; faction: string; name: string; tfName?: string; tfTitle?: string; abilityWindow?: string; tfAbilityWindow?: string; abilityText?: string; tfAbilityText?: string }
type Unit = { id: string; baseType: string; name: string; faction?: string; ability?: string; cost?: number; combatHitsOn?: number; combatDieCount?: number; moveValue?: number; capacityValue?: number; sustainDamage?: boolean; bombardHitsOn?: number; bombardDieCount?: number; afbHitsOn?: number; afbDieCount?: number; spaceCannonHitsOn?: number; spaceCannonDieCount?: number; deepSpaceCannon?: boolean; planetaryShield?: boolean; productionValue?: number }
type Faction = { alias: string; factionName: string; shortName?: string; priorityNumber?: number; startingFleet: string; commodities: number; source: string }
type StrategyCard = { initiative: number; name: string; primaryTexts: string[]; secondaryTexts: string[] }
type Agenda = { name: string; text1: string; text2?: string }
type Deck = { alias: string; cardIDs: string[] }

const dir = process.argv[2]!
const read = <T>(path: string) => JSON.parse(readFileSync(join(dir, `${path}.json`), 'utf8')) as T[]
const british = (text: string) => text.replaceAll('colors', 'colours').replaceAll('color', 'colour').replaceAll('neighbor', 'neighbour').replaceAll('armor', 'armour').trim()

const factionIds: Record<string, string> = {
  arborec: 'arborec', letnev: 'barony-of-letnev', saar: 'clan-of-saar', muaat: 'embers-of-muaat', hacan: 'emirates-of-hacan', sol: 'federation-of-sol', ghost: 'ghosts-of-creuss', l1z1x: 'l1z1x-mindnet', mentak: 'mentak-coalition', naalu: 'naalu-collective', nekro: 'nekro-virus', sardakk: 'sardakk-norr', jolnar: 'universities-of-jol-nar', winnu: 'winnu', xxcha: 'xxcha-kingdom', yin: 'yin-brotherhood', yssaril: 'yssaril-tribes',
  argent: 'argent-flight', empyrean: 'empyrean', mahact: 'mahact-gene-sorcerers', naaz: 'naaz-rokha-alliance', nomad: 'nomad', titans: 'titans-of-ul', cabal: 'vuilraith-cabal',
  bastion: 'last-bastion', ralnel: 'ral-nel-consortium', crimson: 'crimson-rebellion', deepwrought: 'deepwrought-scholarate', firmament: 'firmament', obsidian: 'firmament',
  keleres: 'council-keleres', keleresm: 'council-keleres', keleresx: 'council-keleres', keleresa: 'council-keleres',
}
const factionId = (alias: string | undefined) => {
  const id = alias && factionIds[alias]
  if (!id) throw new Error(`No faction for ${alias}.`)
  return id
}

const pokOnly = { abilities: ['Distant Suns', 'Fabrication', 'Dimensional Tear'], genomes: ['Curious Genome', 'Brutal Genome'], paradigms: ['Forge Legend', 'Opening the Eye'] }
const expansionOf = (list: string[], name: string): Expansion => (list.includes(name) ? 'pok' : 'base')
const checkNames = (label: string, expected: string[], names: string[]) => {
  const missing = expected.filter((name) => !names.includes(name))
  if (missing.length > 0) throw new Error(`No ${label} named ${missing.join(', ')}.`)
}
const checkCount = (label: string, list: unknown[], count: number) => {
  if (list.length !== count) throw new Error(`Expected ${count} ${label}, found ${list.length}.`)
}
const checkUnique = (label: string, list: { id: string }[]) => {
  const ids = list.map((each) => each.id)
  const repeated = ids.filter((id, index) => ids.indexOf(id) !== index)
  if (repeated.length > 0) throw new Error(`Repeated ${label}: ${repeated.join(', ')}.`)
}

const decks = new Map(read<Deck>('decks/twilights_fall').map((deck) => [deck.alias, deck.cardIDs]))
const deck = (alias: string) => {
  const ids = decks.get(alias)
  if (!ids) throw new Error(`No deck ${alias}.`)
  return ids
}

const colours: Record<string, string> = { PROPULSION: 'blue', BIOTIC: 'green', WARFARE: 'red', CYBERNETIC: 'yellow' }
const techs = new Map(read<Tech>('technologies/twilights_fall').map((tech) => [tech.alias, tech]))
const abilities = deck('techs_tf').map((alias) => {
  const tech = techs.get(alias)
  const colour = tech && colours[tech.types[0]!]
  if (!tech || !colour) throw new Error(`No ability ${alias}.`)
  return { id: cardSlug(tech.name), name: tech.name, colour, text: british(tech.text), origin: factionId(tech.faction), expansion: expansionOf(pokOnly.abilities, tech.name) }
})
checkCount('abilities', abilities, 87)
checkNames('ability', pokOnly.abilities, abilities.map((each) => each.name))

const factionTechnology = (alias: string, split: (text: string) => string[]) => {
  const tech = techs.get(alias)
  if (!tech) throw new Error(`No faction technology ${alias}.`)
  const [text, pokText, ...rest] = split(british(tech.text))
  if (!text || !pokText || rest.length > 0) throw new Error(`Expected two abilities on ${tech.name}.`)
  return { id: alias, name: tech.name, text, pokText }
}
const factionTechnologies = [
  factionTechnology('wavelength', (text) => text.split(/(?<=\.) (?=When )/)),
  factionTechnology('antimatter', (text) => text.split('\n')),
]

const leaders = new Map(['leaders/pok', 'leaders/te_leaders', 'leaders/tf_leaders'].flatMap((path) => read<Leader>(path)).map((leader) => [leader.id, leader]))
const leaderCard = (id: string, pok: string[]) => {
  const leader = leaders.get(id)
  const name = leader?.tfName ?? leader?.name
  const text = leader?.tfAbilityText ?? leader?.abilityText
  if (!leader || !name || !text) throw new Error(`No card ${id}.`)
  return { id: cardSlug(name), name, title: leader.tfTitle || null, window: british(leader.tfAbilityWindow ?? leader.abilityWindow ?? ''), text: british(text), origin: factionId(leader.faction), expansion: expansionOf(pok, name) }
}
const genomes = deck('tf_genome').map((id) => leaderCard(id, pokOnly.genomes))
const paradigms = deck('tf_paradigm').map((id) => leaderCard(id, pokOnly.paradigms))
checkCount('genomes', genomes, 31)
checkCount('paradigms', paradigms, 31)
checkNames('genome', pokOnly.genomes, genomes.map((each) => each.name))
checkNames('paradigm', pokOnly.paradigms, paradigms.map((each) => each.name))

const units = new Map(read<Unit>('units/twilights_fall').map((unit) => [unit.id, unit]))
const roll = (hitsOn: number | undefined, dice: number | undefined) => `${hitsOn}${dice && dice > 1 ? ` (x${dice})` : ''}`
const unitAbilities = (unit: Unit) => [
  unit.sustainDamage ? 'Sustain Damage' : null,
  unit.bombardHitsOn ? `Bombardment ${roll(unit.bombardHitsOn, unit.bombardDieCount)}` : null,
  unit.afbHitsOn ? `Anti-Fighter Barrage ${roll(unit.afbHitsOn, unit.afbDieCount)}` : null,
  unit.spaceCannonHitsOn ? `${unit.deepSpaceCannon ? 'Deep Space Cannon' : 'Space Cannon'} ${roll(unit.spaceCannonHitsOn, unit.spaceCannonDieCount)}` : null,
  unit.planetaryShield ? 'Planetary Shield' : null,
  unit.productionValue !== undefined ? `Production ${unit.productionValue}` : null,
].filter((each) => each !== null)
const unitCard = (unit: Unit) => ({
  name: unit.name.replace(/ \(TF\)$/, ''),
  unit: unit.baseType,
  cost: unit.cost === undefined ? null : Math.ceil(unit.cost),
  produces: unit.cost !== undefined && unit.cost < 1 ? Math.round(1 / unit.cost) : 1,
  combat: unit.combatHitsOn ?? null,
  combatDice: unit.combatDieCount ?? 1,
  move: unit.moveValue ?? null,
  capacity: unit.capacityValue ?? null,
  abilities: unitAbilities(unit),
  text: unit.ability ? british(unit.ability) : null,
})
const unitUpgrades = deck('tf_units').map((id) => {
  const unit = units.get(id)
  if (!unit) throw new Error(`No unit upgrade ${id}.`)
  const card = unitCard(unit)
  return { id: cardSlug(card.name), ...card, origin: factionId(unit.faction), expansion: (unit.baseType === 'mech' ? 'pok' : 'base') as Expansion }
})
checkCount('unit upgrades', unitUpgrades, 31)
checkCount('mech unit upgrades', unitUpgrades.filter((each) => each.unit === 'mech'), 3)

const kingColours = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'black']
const kingFactions = read<Faction>('factions/twilights_fall')
const kings = kingFactions.map((king) => {
  const name = king.shortName ?? king.factionName
  const unit = (type: string) => {
    const found = units.get(`${king.alias}_${type}`)
    if (!found) throw new Error(`No ${type} for ${king.factionName}.`)
    const { unit: _type, ...card } = unitCard(found)
    return card
  }
  const colour = /^([a-z]+)tf$/.exec(king.alias)?.[1]
  if (!colour || !kingColours.includes(colour)) throw new Error(`No colour for ${king.factionName}.`)
  return { id: cardSlug(name), name: king.factionName, colour, commodities: king.commodities, flagship: unit('flagship'), mech: unit('mech') }
})
checkCount('Kings', kings, 8)

const unitNames: Record<string, string> = { cv: 'carrier', ca: 'cruiser', cr: 'cruiser', dd: 'destroyer', dn: 'dreadnought', ff: 'fighter', fs: 'flagship', ws: 'warsun', inf: 'infantry', gf: 'infantry', mech: 'mech', mf: 'mech', pds: 'pds', pd: 'pds', sd: 'spacedock' }
const unitOrder = ['flagship', 'warsun', 'dreadnought', 'carrier', 'cruiser', 'destroyer', 'fighter', 'mech', 'infantry', 'pds', 'spacedock']
const startingUnits = (fleet: string) => {
  const counts = new Map<string, number>()
  for (const part of fleet.split(',').map((each) => each.trim()).filter(Boolean)) {
    const match = /^(\d+)?\s*([a-z]+)/.exec(part)
    const unit = match && unitNames[match[2]!]
    if (!match || !unit) throw new Error(`Cannot read starting units "${fleet}".`)
    counts.set(unit, (counts.get(unit) ?? 0) + Number(match[1] ?? 1))
  }
  return unitOrder.filter((unit) => counts.has(unit)).map((unit) => ({ unit, count: counts.get(unit)! }))
}
const referenceFactions = [...read<Faction>('factions/base'), ...read<Faction>('factions/pok'), ...read<Faction>('factions/te_factions'), ...read<Faction>('factions/keleres')].filter((faction) => faction.priorityNumber !== undefined && faction.priorityNumber !== null)
const referenceCards = referenceFactions.map((faction) => ({ factionId: factionId(faction.alias), priority: faction.priorityNumber!, expansion: faction.source === 'base' ? 'base' : faction.source === 'pok' ? 'pok' : 'te', startingUnits: startingUnits(faction.startingFleet) })).sort((a, b) => a.priority - b.priority)
checkCount('faction reference cards', referenceCards, 30)
checkUnique('faction reference cards', referenceCards.map((card) => ({ id: card.factionId })))
const priorities = referenceCards.map((card) => card.priority)
if (priorities.some((priority, index) => priority !== index + 1)) throw new Error(`Expected priority numbers 1 to 30, found ${priorities.join(', ')}.`)

const strategyCards = read<StrategyCard>('strategy_cards/twilights_fall').map((card) => ({ id: cardSlug(card.name), number: card.initiative, name: card.name, primary: card.primaryTexts.map(british), secondary: card.secondaryTexts.map(british) })).sort((a, b) => a.number - b.number)
checkCount('strategy cards', strategyCards, 8)

const edicts = read<Agenda>('agendas/twilights_fall').map((edict) => ({ id: cardSlug(edict.name), name: edict.name, text: british([edict.text1, edict.text2].filter(Boolean).join('\n')) }))
checkCount('edicts', edicts, 10)

const unusedSecretObjectives = ['betray-a-friend', 'dictate-policy', 'drive-the-debate', 'strengthen-bonds']
const knownSecrets = secretObjectives.map((each) => each.id)
checkNames('secret objective', unusedSecretObjectives, knownSecrets)

for (const [label, list] of [['abilities', abilities], ['genomes', genomes], ['paradigms', paradigms], ['unit upgrades', unitUpgrades], ['Kings', kings], ['strategy cards', strategyCards], ['edicts', edicts]] as const) checkUnique(label, list)

const exported = { referenceCards, kings, abilities, genomes, unitUpgrades, paradigms, factionTechnologies, strategyCards, edicts, unusedSecretObjectives }
const out = Object.entries(exported).map(([name, value]) => `export const ${name} = ${JSON.stringify(value, null, 2)} as const\n`).join('\n')
writeFileSync(join(import.meta.dirname, '../../worker/twilight/cards-data.ts'), out.replace(/"([a-zA-Z]+)":/g, '$1:').replace(/"((?:[^"\\]|\\.)*)"/g, (whole, text: string) => (text.includes("'") ? whole : `'${text.replaceAll('\\"', '"')}'`)))
