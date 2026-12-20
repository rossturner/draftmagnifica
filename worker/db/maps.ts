import { sql } from 'kysely'
import { GameError } from '../draft/model.ts'
import { chosenExpansions, type Saved } from '../map/link.ts'
import type { Expansion } from '../map/tiles.ts'
import { chunked, type Db, runBatch } from './client.ts'
import { lockedFrom, mapFrom, optionRow, optionsFrom, spaceRows, weightRows, weightsFrom } from './map-rows.ts'

export const MAX_MAPS = 100

export type SavedMap = { id: string; savedAt: string; content: Saved & { name: string } }

export async function listMaps(db: Db, organiserId: string): Promise<SavedMap[]> {
  const mine = () => db.selectFrom('saved_map').select('id').where('organiser_id', '=', organiserId)
  const [maps, expansions, spaces, weights] = await Promise.all([
    db.selectFrom('saved_map').selectAll().where('organiser_id', '=', organiserId).orderBy('saved_at', 'desc').execute(),
    db.selectFrom('saved_map_expansion').selectAll().where('map_id', 'in', mine()).execute(),
    db.selectFrom('saved_map_space').selectAll().where('map_id', 'in', mine()).execute(),
    db.selectFrom('saved_map_weight').selectAll().where('map_id', 'in', mine()).execute(),
  ])
  const [expansionsOf, spacesOf, weightsOf] = [byMap(expansions), byMap(spaces), byMap(weights)]
  return maps.map(({ id, name, saved_at, ...map }) => {
    const rows = spacesOf.get(id) ?? []
    return {
      id,
      savedAt: saved_at,
      content: {
        name,
        locked: lockedFrom(rows),
        options: optionsFrom(map),
        expansions: chosenExpansions((expansionsOf.get(id) ?? []).map((e) => e.expansion_id as Expansion)),
        weights: weightsFrom(weightsOf.get(id) ?? []),
        map: mapFrom(rows),
      },
    }
  })
}

export async function saveMap(db: Db, d1: D1Database, organiserId: string, { id, savedAt, content }: SavedMap): Promise<void> {
  const { expansions, weights, name, options } = content
  const dealing = optionRow(options)
  const underLimit = sql<string>`CASE WHEN (SELECT count(*) FROM saved_map WHERE organiser_id = ${organiserId} AND id <> ${id}) < ${MAX_MAPS} THEN ${name} END`
  const ownedOnly = sql<string>`CASE WHEN saved_map.organiser_id = ${organiserId} THEN ${savedAt} END`
  try {
    await runBatch(d1, [
      db
        .insertInto('saved_map')
        .values({ id, organiser_id: organiserId, name: underLimit, saved_at: savedAt, ...dealing })
        .onConflict((oc) => oc.column('id').doUpdateSet({ name, saved_at: ownedOnly, ...dealing })),
      db.deleteFrom('saved_map_expansion').where('map_id', '=', id),
      db.deleteFrom('saved_map_space').where('map_id', '=', id),
      db.deleteFrom('saved_map_weight').where('map_id', '=', id),
      ...chunked(expansions.map((e) => ({ map_id: id, expansion_id: e }))).map((rows) => db.insertInto('saved_map_expansion').values(rows)),
      ...chunked(spaceRows(content).map((row) => ({ map_id: id, ...row }))).map((rows) => db.insertInto('saved_map_space').values(rows)),
      ...chunked(weightRows(weights).map((row) => ({ map_id: id, ...row }))).map((rows) => db.insertInto('saved_map_weight').values(rows)),
    ])
  } catch (error) {
    if (String(error).includes('NOT NULL constraint failed: saved_map.name')) {
      throw new GameError('conflict', `You can save up to ${MAX_MAPS} maps. Delete one from My maps to make room.`)
    }
    if (String(error).includes('NOT NULL constraint failed: saved_map.saved_at')) throw missing()
    throw error
  }
}

export async function deleteMap(db: Db, organiserId: string, id: string): Promise<void> {
  const { numDeletedRows } = await db.deleteFrom('saved_map').where('id', '=', id).where('organiser_id', '=', organiserId).executeTakeFirst()
  if (!numDeletedRows) throw missing()
}

const missing = () => new GameError('not_found', 'This map is not in My maps.')

function byMap<Row extends { map_id: string }>(rows: Row[]): Map<string, Row[]> {
  const found = new Map<string, Row[]>()
  for (const row of rows) {
    const group = found.get(row.map_id)
    if (group) group.push(row)
    else found.set(row.map_id, [row])
  }
  return found
}
