import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cardSlug, laws } from '../../worker/play/cards.ts'

type Row = { alias: string; name: string; text: string; points: number; source: string }
const dir = process.argv[2]!
const read = (name: string) => (JSON.parse(readFileSync(join(dir, name), 'utf8')) as Row[]).filter((row) => row.source === 'base' || row.source === 'pok')
const british = (text: string) => text.replaceAll('colors', 'colours').replaceAll('color', 'colour').replaceAll('neighbor', 'neighbour')
const objective = (row: Row) => ({ id: cardSlug(row.name), name: row.name, condition: british(row.text), expansion: row.source as 'base' | 'pok' })
const publics = read('public.json').map((row) => ({ ...objective(row), stage: row.points as 1 | 2 }))
const secrets = read('secret.json').map(objective)
if (publics.length !== 40 || secrets.length !== 40) throw new Error(`Expected 40 and 40, found ${publics.length} and ${secrets.length}.`)
type Agenda = { name: string; type: string; text1: string; text2: string; source: string }
const readAgendas = (name: string) => (JSON.parse(readFileSync(join(dir, name), 'utf8')) as Agenda[]).filter((row) => row.type === 'Law' && (row.source === 'base' || row.source === 'pok'))
const lawTexts: Record<string, string> = {}
for (const row of [...readAgendas('agendas-base.json'), ...readAgendas('agendas-pok.json')]) {
  const id = row.name.endsWith(' (Base Game)') ? `${cardSlug(row.name.replace(' (Base Game)', ''))}-base` : cardSlug(row.name)
  lawTexts[id] = british([row.text1, row.text2].filter(Boolean).join('\n\n'))
}
const missing = laws.filter((each) => !lawTexts[each.id]).map((each) => each.name)
if (missing.length > 0) throw new Error(`No card text for ${missing.join(', ')}.`)
const out = `export const publicObjectives = ${JSON.stringify(publics, null, 2)} as const\n\nexport const secretObjectiveList = ${JSON.stringify(secrets, null, 2)} as const\n\nexport const lawTexts: Record<string, string> = ${JSON.stringify(lawTexts, null, 2)}\n`
writeFileSync(join(import.meta.dirname, '../../worker/play/cards-data.ts'), out.replace(/"([a-z]+)":/g, '$1:').replace(/"((?:[^"\\]|\\.)*)"/g, (whole, text: string) => (text.includes("'") ? whole : `'${text.replaceAll('\\"', '"')}'`)))
