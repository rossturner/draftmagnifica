import { type Compilable, type Insertable, sql } from 'kysely'
import { type Game, GameError, type Player } from '../draft/model.ts'
import { type Db, runBatch } from './client.ts'
import type { DB } from './types.ts'

export const MAX_GAMES = 50
const MAX_PARAMETERS = 100

type PlayerTable = 'ban' | 'ranking' | 'preference' | 'colour_preference' | 'dealt_faction' | 'assignment'
type PlayerRows = { [T in PlayerTable]: Insertable<DB[T]>[] }

export class StaleGame extends Error {}

const flag = (value: boolean) => (value ? 1 : 0)

export async function loadGame(db: Db, id: string): Promise<Game | null> {
  const players = () => db.selectFrom('player').select('id').where('game_id', '=', id)
  const [game, expansions, draft, playerRows, bans, rankings, preferences, colours, dealt, assignments] =
    await Promise.all([
      db.selectFrom('game').selectAll().where('id', '=', id).executeTakeFirst(),
      db.selectFrom('game_expansion').select('expansion_id').where('game_id', '=', id).execute(),
      db.selectFrom('draft').selectAll().where('game_id', '=', id).executeTakeFirst(),
      db.selectFrom('player').selectAll().where('game_id', '=', id).orderBy('seat').execute(),
      db.selectFrom('ban').selectAll().where('game_id', '=', id).execute(),
      db.selectFrom('ranking').selectAll().where('player_id', 'in', players()).execute(),
      db.selectFrom('preference').selectAll().where('player_id', 'in', players()).orderBy('rank').execute(),
      db.selectFrom('colour_preference').selectAll().where('player_id', 'in', players()).orderBy('rank').execute(),
      db.selectFrom('dealt_faction').selectAll().where('player_id', 'in', players()).orderBy('faction_id').execute(),
      db.selectFrom('assignment').selectAll().where('game_id', '=', id).execute(),
    ])
  if (!game || !draft) return null

  return {
    id: game.id,
    organiserId: game.organiser_id,
    title: game.title,
    plannedDate: game.planned_date,
    note: game.note,
    expansionIds: expansions.map((e) => e.expansion_id),
    method: draft.method,
    setSize: draft.set_size,
    setsVisible: draft.sets_visible === null ? null : draft.sets_visible === 1,
    seatMode: game.seat_mode,
    colourMode: game.colour_mode,
    speakerMode: game.speaker_mode,
    speakerPlayerId: game.speaker_player_id,
    stage: game.stage,
    version: game.version,
    createdAt: game.created_at,
    removedPlayersBans: bans
      .filter((b) => b.player_id === null)
      .map((b) => ({ id: b.id, factionId: b.faction_id!, byOrganiser: b.by_organiser === 1 })),
    players: playerRows.map((p): Player => {
      const ban = bans.find((b) => b.player_id === p.id)
      const ranking = rankings.find((r) => r.player_id === p.id)
      const set = dealt.filter((d) => d.player_id === p.id)
      const pick = set.find((d) => d.picked === 1)
      const result = assignments.find((a) => a.player_id === p.id)
      return {
        id: p.id,
        name: p.name,
        seat: p.seat,
        linkVersion: p.link_version,
        joinedAfterBans: p.joined_after_bans === 1,
        ban: ban ? { id: ban.id, factionId: ban.faction_id, byOrganiser: ban.by_organiser === 1 } : null,
        ranking: ranking
          ? {
              factionIds: preferences.filter((r) => r.player_id === p.id).map((r) => r.faction_id),
              byOrganiser: ranking.by_organiser === 1,
            }
          : null,
        colourIds: colours.filter((c) => c.player_id === p.id).map((c) => c.colour_id),
        dealt: set.map((d) => d.faction_id),
        pick: pick ? { factionId: pick.faction_id, byOrganiser: pick.by_organiser === 1 } : null,
        result: result
          ? {
              factionId: result.faction_id,
              colourId: result.colour_id,
              rankReceived: result.rank_received,
              drawPosition: result.draw_position,
              priorityPosition: result.priority_position,
              byOrganiser: result.by_organiser === 1,
            }
          : null,
      }
    }),
  }
}

export async function listGames(db: Db, organiserId: string) {
  const rows = await db
    .selectFrom('game')
    .innerJoin('draft', 'draft.game_id', 'game.id')
    .select(['game.id', 'draft.method', 'game.title', 'game.planned_date as plannedDate', 'game.stage', 'game.created_at as createdAt'])
    .select((eb) => [
      eb.fn
        .coalesce(
          eb
            .selectFrom('player')
            .select(eb.fn.countAll<number>().as('n'))
            .whereRef('player.game_id', '=', 'game.id'),
          sql.lit(0),
        )
        .as('playerCount'),
      eb.fn
        .coalesce(
          eb
            .selectFrom('ban')
            .select(eb.fn.countAll<number>().as('n'))
            .whereRef('ban.game_id', '=', 'game.id')
            .where('ban.player_id', 'is not', null),
          sql.lit(0),
        )
        .as('banned'),
      eb.fn
        .coalesce(
          eb
            .selectFrom('ranking')
            .innerJoin('player', 'player.id', 'ranking.player_id')
            .select(eb.fn.countAll<number>().as('n'))
            .whereRef('player.game_id', '=', 'game.id'),
          sql.lit(0),
        )
        .as('ranked'),
      eb.fn
        .coalesce(
          eb
            .selectFrom('player')
            .select(eb.fn.countAll<number>().as('n'))
            .whereRef('player.game_id', '=', 'game.id')
            .where((player) =>
              player.exists(
                player
                  .selectFrom('dealt_faction')
                  .select('dealt_faction.player_id')
                  .whereRef('dealt_faction.player_id', '=', 'player.id')
                  .where('dealt_faction.picked', '=', 1),
              ),
            ),
          sql.lit(0),
        )
        .as('picked'),
      eb.fn
        .coalesce(
          eb
            .selectFrom('assignment')
            .select(eb.fn.countAll<number>().as('n'))
            .whereRef('assignment.game_id', '=', 'game.id')
            .where('assignment.faction_id', 'is not', null),
          sql.lit(0),
        )
        .as('holding'),
    ])
    .where('game.organiser_id', '=', organiserId)
    .orderBy('game.created_at', 'desc')
    .execute()
  return rows.map(({ banned, ranked, picked, holding, ...game }) => {
    const { playerCount } = game
    const picking = game.method === 'assigned' ? holding : picked
    const done = { setting_up: playerCount, banning: banned, ranking: ranked, picking, leftover: holding, ready: playerCount }
    return { ...game, playerCount, doneCount: done[game.stage] }
  })
}

export async function insertGame(db: Db, d1: D1Database, game: Game): Promise<void> {
  const underLimit = sql<number>`CASE WHEN (SELECT count(*) FROM game WHERE organiser_id = ${game.organiserId}) < ${MAX_GAMES} THEN ${game.version} END`
  try {
    await runBatch(d1, [
      db.insertInto('game').values({ ...gameColumns(game), id: game.id, version: underLimit, created_at: game.createdAt }),
      ...settingsRows(db, game),
      db.insertInto('player').values(game.players.map((p) => playerRow(game, p))),
    ])
  } catch (error) {
    if (String(error).includes('NOT NULL constraint failed: game.version')) {
      throw new GameError('conflict', `You can have ${MAX_GAMES} games at once. Delete one to make room.`)
    }
    throw error
  }
}

export async function saveGame(db: Db, d1: D1Database, before: Game, after: Game): Promise<void> {
  const version = before.version
  const queries: Compilable[] = [
    db
      .updateTable('game')
      .set({
        ...gameColumns(after),
        version: sql<number>`CASE WHEN version = ${version} THEN version + 1 END`,
      })
      .where('id', '=', after.id),
  ]
  if (before.stage === 'setting_up' && settingsChanged(before, after)) {
    queries.push(
      db.deleteFrom('game_expansion').where('game_id', '=', after.id),
      db.deleteFrom('draft').where('game_id', '=', after.id),
      ...settingsRows(db, after),
    )
  }

  const removed = before.players.filter((p) => !after.players.some((q) => q.id === p.id))
  if (removed.length > 0) {
    queries.push(db.deleteFrom('player').where('id', 'in', removed.map((p) => p.id)))
  }
  const changed = after.players.filter((p) => !before.players.includes(p))
  const basics = changed.map((p) => playerRow(after, p))
  if (basics.length > 0) {
    queries.push(
      db
        .insertInto('player')
        .values(basics)
        .onConflict((oc) =>
          oc.column('id').doUpdateSet((eb) => ({
            name: eb.ref('excluded.name'),
            seat: eb.ref('excluded.seat'),
            link_version: eb.ref('excluded.link_version'),
            joined_after_bans: eb.ref('excluded.joined_after_bans'),
          })),
        ),
    )
  }

  const rows = playerRows(after, changed)
  const old = playerRows(before, before.players.filter((p) => changed.some((q) => q.id === p.id)))
  for (const table of Object.keys(rows) as PlayerTable[]) {
    if (JSON.stringify(rows[table]) === JSON.stringify(old[table])) continue
    if (old[table].length > 0) {
      queries.push(db.deleteFrom(table).where('player_id', 'in', changed.map((p) => p.id)))
    }
    queries.push(...insertPlayerRows(db, table, rows[table]))
  }

  const kept = new Set(after.removedPlayersBans.map((b) => b.id))
  const dropped = before.removedPlayersBans.filter((b) => !kept.has(b.id)).map((b) => b.id)
  if (dropped.length > 0) {
    queries.push(
      db.deleteFrom('ban').where('game_id', '=', after.id).where('player_id', 'is', null).where('id', 'in', dropped),
    )
  }
  const strandedBefore = new Set(before.removedPlayersBans.map((b) => b.id))
  const stranded = after.removedPlayersBans.filter((b) => !strandedBefore.has(b.id))
  if (stranded.length > 0) {
    queries.push(
      db.insertInto('ban').values(
        stranded.map((b) => ({
          id: b.id,
          game_id: after.id,
          player_id: null,
          faction_id: b.factionId,
          by_organiser: flag(b.byOrganiser),
        })),
      ),
    )
  }

  let updated: number
  try {
    const [gameRow] = await runBatch(d1, queries)
    updated = gameRow!.meta.changes
  } catch (error) {
    if (String(error).includes('NOT NULL constraint failed: game.version')) throw new StaleGame()
    if (!(await db.selectFrom('game').select('id').where('id', '=', after.id).executeTakeFirst())) updated = 0
    else throw error
  }
  if (updated === 0) throw new GameError('not_found', 'This game does not exist.')
}

function settingsChanged(before: Game, after: Game): boolean {
  const sorted = (game: Game) => [...game.expansionIds].sort().join()
  return (
    sorted(before) !== sorted(after) ||
    before.method !== after.method ||
    before.setSize !== after.setSize ||
    before.setsVisible !== after.setsVisible
  )
}

function gameColumns(game: Game) {
  return {
    organiser_id: game.organiserId,
    title: game.title,
    planned_date: game.plannedDate,
    note: game.note,
    seat_mode: game.seatMode,
    colour_mode: game.colourMode,
    speaker_mode: game.speakerMode,
    speaker_player_id: game.speakerPlayerId,
    stage: game.stage,
  }
}

function settingsRows(db: Db, game: Game): Compilable[] {
  const rows: Compilable[] = [
    db.insertInto('draft').values({
      game_id: game.id,
      method: game.method,
      set_size: game.setSize,
      sets_visible: game.setsVisible === null ? null : flag(game.setsVisible),
    }),
  ]
  if (game.expansionIds.length > 0) {
    rows.push(
      db.insertInto('game_expansion').values(game.expansionIds.map((id) => ({ game_id: game.id, expansion_id: id }))),
    )
  }
  return rows
}

function playerRow(game: Game, p: Player) {
  return {
    id: p.id,
    game_id: game.id,
    name: p.name,
    seat: p.seat,
    link_version: p.linkVersion,
    is_organiser: 0,
    joined_after_bans: flag(p.joinedAfterBans),
  }
}

function playerRows(game: Game, players: Player[]): PlayerRows {
  return {
    ban: players.flatMap((p) =>
      p.ban
        ? {
            id: p.ban.id,
            game_id: game.id,
            player_id: p.id,
            faction_id: p.ban.factionId,
            by_organiser: flag(p.ban.byOrganiser),
          }
        : [],
    ),
    ranking: players.flatMap((p) =>
      p.ranking ? { player_id: p.id, by_organiser: flag(p.ranking.byOrganiser) } : [],
    ),
    preference: players.flatMap((p) =>
      (p.ranking?.factionIds ?? []).map((id, i) => ({ player_id: p.id, rank: i + 1, faction_id: id })),
    ),
    colour_preference: players.flatMap((p) =>
      p.colourIds.map((id, i) => ({ player_id: p.id, rank: i + 1, colour_id: id })),
    ),
    dealt_faction: players.flatMap((p) =>
      p.dealt.map((id) => ({
        player_id: p.id,
        faction_id: id,
        picked: flag(p.pick?.factionId === id),
        by_organiser: flag(p.pick?.factionId === id && p.pick.byOrganiser),
      })),
    ),
    assignment: players.flatMap((p) =>
      p.result
        ? {
            player_id: p.id,
            game_id: game.id,
            faction_id: p.result.factionId,
            colour_id: p.result.colourId,
            rank_received: p.result.rankReceived,
            draw_position: p.result.drawPosition,
            priority_position: p.result.priorityPosition,
            by_organiser: flag(p.result.byOrganiser),
          }
        : [],
    ),
  }
}

const playerTableInserts = (db: Db): { [T in PlayerTable]: (rows: PlayerRows[T]) => Compilable } => ({
  ban: (rows) => db.insertInto('ban').values(rows),
  ranking: (rows) => db.insertInto('ranking').values(rows),
  preference: (rows) => db.insertInto('preference').values(rows),
  colour_preference: (rows) => db.insertInto('colour_preference').values(rows),
  dealt_faction: (rows) => db.insertInto('dealt_faction').values(rows),
  assignment: (rows) => db.insertInto('assignment').values(rows),
})

function insertPlayerRows<T extends PlayerTable>(db: Db, table: T, rows: PlayerRows[T]): Compilable[] {
  const insert: (rows: PlayerRows[T]) => Compilable = playerTableInserts(db)[table]
  return chunked(rows).map((chunk) => insert(chunk))
}

function chunked<Rows extends object[]>(rows: Rows): Rows[] {
  if (rows.length === 0) return []
  const size = Math.floor(MAX_PARAMETERS / Object.keys(rows[0]!).length)
  return Array.from({ length: Math.ceil(rows.length / size) }, (_, i) => rows.slice(i * size, (i + 1) * size) as Rows)
}
