import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { GameError } from '../draft/model.ts'
import { MAX_PACKS } from '../twilight/cards.ts'

const id = z.string().min(1).max(64)
const ids = z.array(id).max(100)
const name = z.string().trim().min(1, 'Enter a name.').max(40, 'A name can be at most 40 characters.')

function isDate(value: string): boolean {
  if (!/^\d{4}-(0[1-9]|1[0-2])(-\d{2})?$/.test(value)) return false
  const date = new Date(`${value.length === 7 ? `${value}-01` : value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

const details = {
  title: z.string().trim().min(1, 'Enter a title.').max(100, 'A title can be at most 100 characters.'),
  plannedDate: z.string().refine(isDate, 'Enter a date or a month.').nullable(),
  note: z.string().trim().max(1000, 'A note can be at most 1,000 characters.'),
}

const miltyRules = z.object({ minValue: z.number(), maxValue: z.number(), minResources: z.number().int(), minInfluence: z.number().int(), minOpen: z.number().int(), minAlpha: z.number().int(), minBeta: z.number().int(), minLegendary: z.number().int(), maxLegendary: z.number().int(), safePath: z.number().int(), frontPlanet: z.number().int(), highNext: z.number().int() })

const settings = {
  expansionIds: z
    .array(id)
    .max(10)
    .refine((list) => new Set(list).size === list.length, 'Choose each expansion once.'),
  method: z.enum(['ban_rank', 'dealt_sets', 'assigned']),
  setSize: z.number().int().nullable(),
  setsVisible: z.boolean().nullable(),
  seatMode: z.enum(['manual', 'random']),
  colourMode: z.enum(['faction', 'players', 'random']),
  speakerMode: z.enum(['organiser', 'random', 'draft', 'table']),
  systemMode: z.enum(['table', 'organiser', 'players']).default('table'),
  mapVisibility: z.enum(['start', 'factions']).default('start'),
  handMode: z.enum(['kept', 'passed']).default('kept'),
  setup: z.enum(['standard', 'milty']).default('standard'),
  mode: z.enum(['standard', 'twilight']).default('standard'),
  twilight: z.object({ dealing: z.enum(['even', 'random']), packCount: z.number().int().min(1).max(MAX_PACKS).nullable() }).nullable().default(null),
  milty: z.object({
    style: z.enum(['milty', 'eq', 'nucleus']).default('milty'),
    sliceCount: z.number().int(), poolSize: z.number().int(), bans: z.boolean(),
    source: z.enum(['random', 'pasted']), orderMode: z.enum(['random', 'manual']),
    rules: miltyRules,
  }).nullable().default(null),
}

const layout = z.object({ slug: id.nullable(), link: z.string().max(5000).nullable(), openedFrom: z.string().max(5000).nullish() })

const position = z.number().int().min(0)

const requestId = z.string().min(1).max(64)
const counter = z.number().int().min(0)
const objective = id
const action = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('choose'), card: id, chooser: id, receiver: id.optional() }),
  z.object({ kind: z.literal('giveBack'), card: id }),
  z.object({ kind: z.enum(['endTurn', 'pass', 'act', 'speaker', 'zero']), playerId: id }),
  z.object({ kind: z.enum(['next', 'previous']), counter }),
  z.object({ kind: z.enum(['reveal', 'unreveal']), objective }),
  z.object({ kind: z.literal('change'), from: objective, to: objective }),
  z.object({ kind: z.enum(['score', 'unscore']), objective, playerId: id }),
  z.object({ kind: z.literal('secret'), playerId: id, points: z.union([z.literal(1), z.literal(-1)]), again: z.boolean().optional() }),
  z.object({ kind: z.literal('law'), law: id, playerId: id.optional(), secret: id.optional(), scorer: id.optional() }),
  z.object({ kind: z.enum(['discard', 'removeLaw']), law: id }),
  z.object({ kind: z.literal('moveLaw'), law: id, playerId: id }),
  z.object({ kind: z.literal('points'), source: id, players: z.array(z.object({ playerId: id, points: z.number().int() })).min(1).max(9), from: id.optional(), description: z.string().max(100).optional(), again: z.boolean().optional() }),
  z.object({ kind: z.literal('move'), position: counter, from: id, playerId: id }),
  z.object({ kind: z.literal('remove'), position: counter, playerId: id }),
  z.object({ kind: z.literal('tyrant'), playerId: id }),
  z.object({ kind: z.literal('edict'), edict: id, playerId: id.optional(), replaces: counter.optional(), extra: z.boolean().optional(), again: z.boolean().optional() }),
  z.object({ kind: z.literal('removeEdict'), position: counter }),
  z.object({ kind: z.enum(['gainCard', 'loseCard']), card: id, playerId: id }),
  z.object({ kind: z.literal('finish'), winner: id, counter }),
])

export const schemas = {
  playStart: z.object({ requestId, speakerPlayerId: id.nullable(), victoryPoints: z.number().int() }),
  playRecord: z.object({ requestId, action }),
  playUndo: z.object({ counter }),
  placement: z.object({ position, tile: id, key: z.string().regex(/^-?\d{1,2},-?\d{1,2}$/) }),
  undo: z.object({ position }),
  twilightKeep: z.object({ card: id, held: z.number().int().min(0).max(7) }),
  twilightStarting: z.object({ cards: ids }),
  twilightAssignment: z.object({ priority: id, home: id, units: id, kingIds: ids }),
  miltyPick: z.object({
    position,
    pick: z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('faction'), factionId: id }),
      z.object({ kind: z.literal('slice'), slice: z.number().int().min(0).max(40) }),
      z.object({ kind: z.literal('seat'), seat: z.number().int().min(0).max(8) }),
      z.object({ kind: z.literal('pack'), pack: z.number().int().min(0).max(MAX_PACKS - 1) }),
      z.object({ kind: z.literal('king'), kingId: id }),
    ]),
  }),
  miltyReroll: z.object({ slice: z.number().int().min(0).max(40).nullable() }),
  miltyRules: z.object({ rules: miltyRules }),
  newGame: z.object({
    ...details,
    note: details.note.default(''),
    ...settings,
    playerNames: z.array(name).max(9, 'A game can have at most 9 players.'),
    layout: layout.optional(),
    pasted: z.string().max(2000).nullish(),
  }),
  gameForm: z.object({
    ...details,
    ...settings,
    players: z.array(z.object({ id: id.nullable(), name })).max(9, 'A game can have at most 9 players.'),
    layout: layout.optional(),
    pasted: z.string().max(2000).nullish(),
  }),
  details: z.object(details),
  settings: z.object(settings),
  layout,
  seats: z.object({ playerIds: ids }),
  speaker: z.object({ playerId: id }),
  name: z.object({ name }),
  displayName: z.object({ displayName: name }),
  player: z.object({ name }),
  key: z.object({ key: z.string().max(200) }),
  faction: z.object({ factionId: id.nullable() }),
  ban: z.object({ factionId: id.nullable() }),
  ranking: z.object({ factionIds: ids, colourIds: ids }),
  pick: z.object({ factionId: id, colourIds: ids }),
  savedMap: z.object({ link: z.string().max(5000) }),
}

z.config({ customError: () => 'The page sent something the site cannot accept. Reload the page and try again.' })

export const body = <T extends z.ZodType>(schema: T) =>
  zValidator('json', schema, (result) => {
    if (result.success) return
    const [issue] = result.error.issues
    const field = issue?.path[0]
    throw new GameError('invalid', issue?.message ?? 'The page sent something the site cannot accept. Reload the page and try again.', typeof field === 'string' ? field : undefined)
  })
