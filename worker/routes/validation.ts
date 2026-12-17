import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { GameError } from '../draft/model.ts'

const id = z.string().min(1).max(64)
const ids = z.array(id).max(100)
const name = z.string().trim().min(1, 'Enter a name.').max(40)

function isDate(value: string): boolean {
  if (!/^\d{4}-(0[1-9]|1[0-2])(-\d{2})?$/.test(value)) return false
  const date = new Date(`${value.length === 7 ? `${value}-01` : value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

const details = {
  title: z.string().trim().min(1, 'Enter a title.').max(100),
  plannedDate: z.string().refine(isDate, 'Enter a date or a month.').nullable(),
}

const settings = {
  expansionIds: z
    .array(id)
    .max(10)
    .refine((list) => new Set(list).size === list.length, 'Choose each expansion once.'),
  method: z.enum(['ban_rank', 'dealt_sets']),
  setSize: z.number().int().nullable(),
  setsVisible: z.boolean().nullable(),
  seatMode: z.enum(['manual', 'random']),
  colourMode: z.enum(['faction', 'players', 'random']),
  speakerMode: z.enum(['organiser', 'random', 'draft', 'table']),
}

export const schemas = {
  newGame: z.object({
    ...details,
    ...settings,
    playerNames: z.array(name).max(9),
    organiserSeat: z.number().int().min(1).max(9).nullable(),
  }),
  details: z.object(details),
  settings: z.object(settings),
  seats: z.object({ playerIds: ids }),
  speaker: z.object({ playerId: id }),
  name: z.object({ name }),
  player: z.object({ name, asOrganiser: z.boolean().optional() }),
  key: z.object({ key: z.string().max(200) }),
  ban: z.object({ factionId: id.nullable() }),
  ranking: z.object({ factionIds: ids, colourIds: ids }),
  pick: z.object({ factionId: id.nullish(), colourIds: ids }),
}

z.config({ customError: () => 'Invalid request.' })

export const body = <T extends z.ZodType>(schema: T) =>
  zValidator('json', schema, (result) => {
    if (!result.success) throw new GameError('invalid', result.error.issues[0]?.message ?? 'Invalid request.')
  })
