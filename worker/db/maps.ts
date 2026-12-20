import { sql } from 'kysely'
import { GameError } from '../draft/model.ts'
import { changedWeights, chosenExpansions, type Saved } from '../map/link.ts'
import { type Space, spaceKey } from '../map/spaces.ts'
import type { Expansion } from '../map/tiles.ts'
import { usualWeights, type Weight } from '../map/value.ts'
import { chunked, type Db, runBatch } from './client.ts'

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
    const placed = rows.filter((s) => s.tile !== null)
    return {
      id,
      savedAt: saved_at,
      content: {
        name,
        locked: rows.filter((s) => s.locked === 1).map(spaceKey),
        options: {
          pairs: map.pairs === 1,
          redShare: map.red_share,
          minAlpha: map.min_alpha,
          minBeta: map.min_beta,
          minLegendary: map.min_legendary,
          maxLegendary: map.max_legendary,
        },
        expansions: chosenExpansions((expansionsOf.get(id) ?? []).map((e) => e.expansion_id as Expansion)),
        weights: { ...usualWeights, ...Object.fromEntries((weightsOf.get(id) ?? []).map((w) => [w.weight as Weight, w.value])) },
        map: {
          spaces: [
            { q: 0, r: 0, kind: 'rex' },
            ...rows.map(({ q, r, kind, tile, turn, seat }): Space =>
              kind === 'home' ? { q, r, kind, seat: seat! } : kind === 'lane' ? { q, r, kind, tile: tile!, turn: turn! } : { q, r, kind }),
          ],
          tiles: Object.fromEntries(placed.filter((s) => s.kind === 'system').map((s) => [spaceKey(s), s.tile!])),
          homes: Object.fromEntries(placed.filter((s) => s.kind === 'home').map((s) => [s.seat!, s.tile!])),
        },
      },
    }
  })
}

export async function saveMap(db: Db, d1: D1Database, organiserId: string, { id, savedAt, content }: SavedMap): Promise<void> {
  const { map, expansions, weights, name, locked, options } = content
  const spaces = map.spaces.flatMap((s) => {
    if (s.kind === 'rex') return []
    const tile = s.kind === 'lane' ? s.tile : s.kind === 'home' ? map.homes[s.seat] : map.tiles[spaceKey(s)]
    return { map_id: id, q: s.q, r: s.r, kind: s.kind, tile: tile ?? null, turn: s.kind === 'lane' ? s.turn : null, seat: s.kind === 'home' ? s.seat : null, locked: locked.includes(spaceKey(s)) ? 1 : 0 }
  })
  const dealing = {
    pairs: options.pairs ? 1 : 0,
    red_share: options.redShare,
    min_alpha: options.minAlpha,
    min_beta: options.minBeta,
    min_legendary: options.minLegendary,
    max_legendary: options.maxLegendary,
  }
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
      ...chunked(spaces).map((rows) => db.insertInto('saved_map_space').values(rows)),
      ...chunked(changedWeights(weights).map((weight) => ({ map_id: id, weight, value: weights[weight] }))).map((rows) => db.insertInto('saved_map_weight').values(rows)),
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
