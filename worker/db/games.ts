import { type Compilable, type InferResult, type Insertable, sql } from 'kysely'
import { type Game, GameError, type Player, type Twilight } from '../draft/model.ts'
import { ruleNames } from '../milty/rules.ts'
import { styleSlots, usualRulesFor } from '../milty/styles.ts'
import { chosenExpansions } from '../map/link.ts'
import type { PlayRecord } from '../play/model.ts'
import { playState } from '../play/state.ts'
import type { Keep } from '../twilight/passing.ts'
import { SPLICE_CARDS } from '../twilight/cards.ts'
import type { Expansion } from '../map/tiles.ts'
import { chunked, type Db, runBatch } from './client.ts'
import { lockedFrom, mapFrom, optionRow, optionsFrom, spaceRows, weightRows, weightsFrom } from './map-rows.ts'
import type { DB } from './types.ts'

export const MAX_GAMES = 50

type PlayerTable = 'ban' | 'ranking' | 'preference' | 'colour_preference' | 'dealt_faction' | 'assignment'
type PlayerRows = { [T in PlayerTable]: Insertable<DB[T]>[] }

export class StaleGame extends Error {}

function groupSlices(rows: { slice: number; slot: number; tile: string }[]): string[][] {
  const slices: string[][] = []
  for (const r of [...rows].sort((a, b) => a.slice - b.slice || a.slot - b.slot)) (slices[r.slice] ??= []).push(r.tile)
  return slices
}

const flag = (value: boolean) => (value ? 1 : 0)

export async function loadGame(db: Db, d1: D1Database, id: string): Promise<Game | null> {
  const players = () => db.selectFrom('player').select('id').where('game_id', '=', id)
  const queries = {
    game: db.selectFrom('game').selectAll().where('id', '=', id),
    expansions: db.selectFrom('game_expansion').select('expansion_id').where('game_id', '=', id),
    draft: db.selectFrom('draft').selectAll().where('game_id', '=', id),
    players: db.selectFrom('player').selectAll().where('game_id', '=', id).orderBy('seat'),
    bans: db.selectFrom('ban').selectAll().where('game_id', '=', id),
    rankings: db.selectFrom('ranking').selectAll().where('player_id', 'in', players()),
    preferences: db.selectFrom('preference').selectAll().where('player_id', 'in', players()).orderBy('rank'),
    colours: db.selectFrom('colour_preference').selectAll().where('player_id', 'in', players()).orderBy('rank'),
    dealt: db.selectFrom('dealt_faction').selectAll().where('player_id', 'in', players()).orderBy('faction_id'),
    assignments: db.selectFrom('assignment').selectAll().where('game_id', '=', id),
    ownMap: db.selectFrom('game_map').selectAll().where('game_id', '=', id),
    spaces: db.selectFrom('game_map_space').selectAll().where('game_id', '=', id),
    weights: db.selectFrom('game_map_weight').selectAll().where('game_id', '=', id),
    hands: db.selectFrom('hand_tile').selectAll().where('game_id', '=', id).orderBy('position'),
    placements: db.selectFrom('placement').selectAll().where('game_id', '=', id).orderBy('position'),
    records: db.selectFrom('play_record').selectAll().where('game_id', '=', id).orderBy('position'),
    recordPlayers: db.selectFrom('play_record_player').selectAll().where('game_id', '=', id).orderBy('position').orderBy('role'),
    sliceSystems: db.selectFrom('milty_slice_system').selectAll().where('game_id', '=', id).orderBy('slice').orderBy('slot'),
    pool: db.selectFrom('milty_pool').selectAll().where('game_id', '=', id).orderBy('position'),
    picks: db.selectFrom('milty_pick').selectAll().where('game_id', '=', id).orderBy('position'),
    rules: db.selectFrom('milty_rule').selectAll().where('game_id', '=', id),
    fixed: db.selectFrom('milty_fixed_system').selectAll().where('game_id', '=', id),
    twilightDealt: db.selectFrom('twilight_dealt').selectAll().where('game_id', '=', id).orderBy('hand').orderBy('position'),
    twilightKeeps: db.selectFrom('twilight_keep').selectAll().where('game_id', '=', id).orderBy('position'),
    twilightAssignments: db.selectFrom('twilight_assignment').selectAll().where('game_id', '=', id),
    twilightRanks: db.selectFrom('twilight_king_rank').selectAll().where('game_id', '=', id).orderBy('rank'),
    twilightObjectives: db.selectFrom('twilight_objective').selectAll().where('game_id', '=', id).orderBy('position'),
    twilightStarting: db.selectFrom('twilight_starting').selectAll().where('game_id', '=', id).orderBy('position'),
  }
  const results = await runBatch(d1, Object.values(queries))
  const rows = Object.fromEntries(Object.keys(queries).map((key, i) => [key, results[i]!.results])) as { [K in keyof typeof queries]: InferResult<(typeof queries)[K]> }
  const { game: [game], draft: [draft], ownMap: [ownMap], expansions, players: playerRows, bans, rankings, preferences, colours, dealt, assignments, spaces, weights } = rows
  const { hands: handRows, placements: placementRows, records: recordRows, recordPlayers: recordPlayerRows, sliceSystems: sliceRows, pool: poolRows, picks: pickRows, rules: ruleRows, fixed: fixedRows } = rows
  const { twilightDealt, twilightKeeps, twilightAssignments, twilightRanks, twilightObjectives, twilightStarting } = rows
  if (!game || !draft) return null
  const style = game.milty_style ?? 'milty'
  const recordPlayers = new Map<number, PlayRecord['players']>()
  for (const p of recordPlayerRows) {
    if (!recordPlayers.has(p.position)) recordPlayers.set(p.position, [])
    recordPlayers.get(p.position)!.push({ playerId: p.player_id, role: p.role, points: p.points })
  }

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
    systemMode: game.system_mode,
    mapVisibility: game.map_visibility,
    handMode: game.hand_mode,
    setup: game.setup,
    milty: game.setup === 'milty'
      ? {
          style,
          sliceCount: game.milty_slice_count!,
          poolSize: game.milty_pool_size!,
          bans: game.milty_bans === 1,
          source: game.milty_source!,
          orderMode: game.milty_order!,
          rules: { ...usualRulesFor[style], ...Object.fromEntries(ruleRows.map((r) => [r.rule, r.value])) },
        }
      : null,
    draftState: game.setup === 'milty'
      ? {
          slices: groupSlices(sliceRows),
          fixed: Object.fromEntries(fixedRows.map((r) => [`${r.q},${r.r}`, r.tile])),
          pool: poolRows.map((r) => r.faction_id),
          order: pickOrderFrom(playerRows),
          picks: pickRows.map((r) => ({
            playerId: r.player_id,
            madeBy: r.made_by,
            ...(r.kind === 'faction' ? { kind: 'faction' as const, factionId: r.faction_id! } : r.kind === 'slice' ? { kind: 'slice' as const, slice: r.slice! } : r.kind === 'pack' ? { kind: 'pack' as const, pack: r.pack! } : r.kind === 'king' ? { kind: 'king' as const, kingId: r.king_id! } : { kind: 'seat' as const, seat: r.seat! }),
          })),
        }
      : null,
    mode: game.mode,
    twilight: game.mode === 'twilight' ? { dealing: game.twilight_dealing!, packCount: game.twilight_packs } : null,
    twilightState: twilightFrom(game.setup, pickOrderFrom(playerRows), { twilightDealt, twilightKeeps, twilightAssignments, twilightRanks, twilightObjectives, twilightStarting }),
    victoryPoints: game.victory_points,
    records: recordRows.map((r): PlayRecord => ({
      position: r.position,
      kind: r.kind,
      card: r.card,
      fromCard: r.from_card,
      description: r.description,
      refersTo: r.refers_to,
      requestId: r.request_id,
      recordedBy: r.recorded_by,
      recordedByName: r.recorded_by_name,
      recordedAt: r.recorded_at,
      players: recordPlayers.get(r.position) ?? [],
    })),
    playCounter: game.play_counter,
    layoutSlug: game.layout_slug,
    mapRevealed: game.map_revealed === 1,
    map: ownMap
      ? { map: mapFrom(spaces), expansions: chosenExpansions(expansions.map((e) => e.expansion_id as Expansion)), weights: weightsFrom(weights), locked: lockedFrom(spaces).sort(), options: optionsFrom(ownMap), name: ownMap.name ?? undefined }
      : null,
    build: handRows.length > 0
      ? {
          hands: Array.from({ length: playerRows.length }, (_, hand) => handRows.filter((t) => t.hand === hand).map((t) => t.tile)),
          extras: handRows.filter((t) => t.hand === null).map((t) => t.tile),
          placements: placementRows.map((p) => ({ key: `${p.q},${p.r}`, tile: p.tile, playerId: p.player_id, automatic: p.automatic === 1, byOrganiser: p.by_organiser === 1, placedByName: p.placed_by_name })),
          closed: game.build_closed === 1,
        }
      : null,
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
              kingId: result.king_id,
              homeId: result.home_id,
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

const pickOrderFrom = (rows: { id: string; pick_position: number | null }[]) => rows.filter((p) => p.pick_position !== null).sort((a, b) => a.pick_position! - b.pick_position!).map((p) => p.id)

function grouped(pairs: [string, string][]): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const [playerId, value] of pairs) (out[playerId] ??= []).push(value)
  return out
}

function handsFrom(rows: { hand: number; position: number; card: string }[]): string[][] {
  const hands: string[][] = []
  for (const r of rows) (hands[r.hand] ??= []).push(r.card)
  return hands
}

function twilightFrom(
  setup: Game['setup'],
  order: string[],
  rows: {
    twilightDealt: { draft: 'reference' | 'splice'; hand: number; position: number; card: string }[]
    twilightKeeps: { draft: 'reference' | 'splice'; player_id: string; card: string; made_by: 'player' | 'site' }[]
    twilightAssignments: { player_id: string; priority_card: string; home_card: string; units_card: string }[]
    twilightRanks: { player_id: string; king_id: string }[]
    twilightObjectives: { objective: string }[]
    twilightStarting: { player_id: string; card: string }[]
  },
): Twilight | null {
  const dealt = (draft: 'reference' | 'splice') => rows.twilightDealt.filter((r) => r.draft === draft)
  const keeps = (draft: 'reference' | 'splice'): Keep[] => rows.twilightKeeps.filter((r) => r.draft === draft).map((r) => ({ playerId: r.player_id, card: r.card, madeBy: r.made_by }))
  if (dealt('reference').length === 0) return null
  return {
    order: setup === 'milty' ? [] : order,
    hands: handsFrom(dealt('reference')),
    keeps: keeps('reference'),
    assignments: Object.fromEntries(rows.twilightAssignments.map((r) => [r.player_id, { priority: r.priority_card, home: r.home_card, units: r.units_card }])),
    rankings: grouped(rows.twilightRanks.map((r) => [r.player_id, r.king_id])),
    objectives: rows.twilightObjectives.map((r) => r.objective),
    splice: dealt('splice').length > 0 ? { hands: handsFrom(dealt('splice')), keeps: keeps('splice') } : null,
    starting: grouped(rows.twilightStarting.map((r) => [r.player_id, r.card])),
  }
}

export async function listGames(db: Db, organiserId: string) {
  const rows = await db
    .selectFrom('game')
    .innerJoin('draft', 'draft.game_id', 'game.id')
    .select(['game.id', 'draft.method', 'game.title', 'game.planned_date as plannedDate', 'game.stage', 'game.created_at as createdAt', 'game.system_mode as systemMode', 'game.setup', 'game.mode', 'game.play_round as playRound'])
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
      eb.fn
        .coalesce(
          eb.selectFrom('placement').select(eb.fn.countAll<number>().as('n')).whereRef('placement.game_id', '=', 'game.id'),
          sql.lit(0),
        )
        .as('placed'),
      eb.fn
        .coalesce(
          eb.selectFrom('hand_tile').select(eb.fn.countAll<number>().as('n')).whereRef('hand_tile.game_id', '=', 'game.id'),
          sql.lit(0),
        )
        .as('dealt'),
      eb.fn.coalesce(sql<number>`(SELECT count(*) FROM (SELECT player_id FROM milty_pick WHERE milty_pick.game_id = game.id GROUP BY player_id HAVING count(*) = 3))`, sql.lit(0)).as('miltyDone'),
      eb.fn.coalesce(eb.selectFrom('twilight_keep').select(eb.fn.countAll<number>().as('n')).whereRef('twilight_keep.game_id', '=', 'game.id').where('twilight_keep.draft', '=', 'reference'), sql.lit(0)).as('twilightKept'),
      eb.fn.coalesce(eb.selectFrom('twilight_assignment').select(eb.fn.countAll<number>().as('n')).whereRef('twilight_assignment.game_id', '=', 'game.id'), sql.lit(0)).as('twilightDone'),
      eb.fn.coalesce(eb.selectFrom('twilight_dealt').select(eb.fn.countAll<number>().as('n')).whereRef('twilight_dealt.game_id', '=', 'game.id').where('twilight_dealt.draft', '=', 'splice'), sql.lit(0)).as('spliceDealt'),
      eb.fn.coalesce(sql<number>`(SELECT count(*) FROM (SELECT player_id FROM twilight_keep WHERE twilight_keep.game_id = game.id AND twilight_keep.draft = 'splice' GROUP BY player_id HAVING count(*) = ${SPLICE_CARDS}))`, sql.lit(0)).as('spliceKept'),
      eb.fn.coalesce(sql<number>`(SELECT count(DISTINCT player_id) FROM twilight_starting WHERE twilight_starting.game_id = game.id)`, sql.lit(0)).as('startingChosen'),
      eb.selectFrom('player').select('player.name').whereRef('player.id', '=', 'game.play_winner_id').as('winnerName'),
    ])
    .where('game.organiser_id', '=', organiserId)
    .orderBy('game.created_at', 'desc')
    .execute()
  return rows.map(({ banned, ranked, picked, holding, systemMode, placed, dealt, miltyDone, twilightDone, twilightKept, spliceDealt, spliceKept, startingChosen, mode, method, ...game }) => {
    const { playerCount, setup } = game
    const milty = setup === 'milty'
    const picking = milty ? miltyDone : method === 'assigned' ? holding : picked
    const done = { setting_up: playerCount, banning: banned, ranking: ranked, picking, leftover: holding, ready: playerCount }
    const building = !milty && systemMode === 'players' && game.stage === 'ready' && (dealt === 0 || placed < dealt)
    const choosing = mode === 'twilight' && game.stage === 'picking' ? (milty ? (miltyDone >= playerCount ? ('assign' as const) : ('picks' as const)) : twilightKept >= 3 * playerCount ? ('assign' as const) : ('cards' as const)) : null
    const afterwards = mode === 'twilight' && game.stage === 'ready' ? (spliceDealt === 0 ? ('map' as const) : spliceKept < playerCount ? ('splice' as const) : startingChosen < playerCount ? ('starting' as const) : null) : null
    const twilightPhase = choosing ?? afterwards
    const countsByPhase = { picks: miltyDone, cards: twilightDone, assign: twilightDone, map: playerCount, splice: spliceKept, starting: startingChosen }
    const doneCount = twilightPhase ? countsByPhase[twilightPhase] : done[game.stage]
    return { ...game, mode, twilightPhase, method: milty || mode === 'twilight' ? null : method, playerCount, doneCount, building }
  })
}

export async function insertGame(db: Db, d1: D1Database, game: Game): Promise<void> {
  const underLimit = sql<number>`CASE WHEN (SELECT count(*) FROM game WHERE organiser_id = ${game.organiserId}) < ${MAX_GAMES} THEN ${game.version} END`
  try {
    await runBatch(d1, [
      db.insertInto('game').values({ ...gameColumns(game), id: game.id, version: underLimit, created_at: game.createdAt }),
      ...settingsRows(db, game),
      db.insertInto('player').values(game.players.map((p) => playerRow(game, p))),
      ...miltyQueries(db, null, game),
      ...twilightQueries(db, null, game),
      ...mapRows(db, game),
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
  const reordered = pickOrder(before).join() !== pickOrder(after).join()
  const changed = after.players.filter((p) => reordered || !before.players.includes(p))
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
            pick_position: eb.ref('excluded.pick_position'),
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

  if (before.map !== after.map) {
    if (before.map) queries.push(db.deleteFrom('game_map').where('game_id', '=', after.id))
    queries.push(...mapRows(db, after))
  }
  queries.push(...miltyQueries(db, before, after))
  queries.push(...twilightQueries(db, before, after))
  queries.push(...buildQueries(db, before, after))
  queries.push(...recordQueries(db, before, after))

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

function miltyQueries(db: Db, before: Game | null, after: Game): Compilable[] {
  const queries: Compilable[] = []
  const id = after.id
  const [old, next] = [before?.draftState ?? null, after.draftState]
  if (old?.slices !== next?.slices) {
    if (old) queries.push(db.deleteFrom('milty_slice_system').where('game_id', '=', id))
    const slots = styleSlots[after.milty?.style ?? 'milty']
    const rows = (next?.slices ?? []).flatMap((tiles, slice) => tiles.map((tile, i) => ({ game_id: id, slice, slot: slots[i]!, tile })))
    queries.push(...chunked(rows).map((chunk) => db.insertInto('milty_slice_system').values(chunk)))
  }
  if (old?.fixed !== next?.fixed) {
    if (old) queries.push(db.deleteFrom('milty_fixed_system').where('game_id', '=', id))
    const rows = Object.entries(next?.fixed ?? {}).map(([key, tile]) => {
      const [q, r] = key.split(',').map(Number) as [number, number]
      return { game_id: id, q, r, tile }
    })
    queries.push(...chunked(rows).map((chunk) => db.insertInto('milty_fixed_system').values(chunk)))
  }
  if (old?.pool !== next?.pool) {
    if (old) queries.push(db.deleteFrom('milty_pool').where('game_id', '=', id))
    queries.push(...chunked((next?.pool ?? []).map((faction_id, position) => ({ game_id: id, position, faction_id }))).map((chunk) => db.insertInto('milty_pool').values(chunk)))
  }
  if (old?.picks !== next?.picks) {
    const [had, has] = [old?.picks ?? [], next?.picks ?? []]
    const differs = has.findIndex((p, i) => p !== had[i])
    const kept = differs < 0 ? has.length : differs
    if (had.length > kept) queries.push(db.deleteFrom('milty_pick').where('game_id', '=', id).where('position', '>=', kept))
    const rows = has.slice(kept).map((p, i) => ({ game_id: id, position: kept + i, player_id: p.playerId, kind: p.kind, faction_id: p.kind === 'faction' ? p.factionId : null, slice: p.kind === 'slice' ? p.slice : null, seat: p.kind === 'seat' ? p.seat : null, pack: p.kind === 'pack' ? p.pack : null, king_id: p.kind === 'king' ? p.kingId : null, made_by: p.madeBy }))
    queries.push(...chunked(rows).map((chunk) => db.insertInto('milty_pick').values(chunk)))
  }
  const rules = (game: Game | null) => (game?.milty ? ruleNames.filter((name) => game.milty!.rules[name] !== usualRulesFor[game.milty!.style][name]).map((name) => ({ game_id: id, rule: name, value: game.milty!.rules[name] })) : [])
  const [oldRules, newRules] = [rules(before), rules(after)]
  if (JSON.stringify(oldRules) !== JSON.stringify(newRules)) {
    if (oldRules.length) queries.push(db.deleteFrom('milty_rule').where('game_id', '=', id))
    queries.push(...chunked(newRules).map((chunk) => db.insertInto('milty_rule').values(chunk)))
  }
  return queries
}

function twilightQueries(db: Db, before: Game | null, after: Game): Compilable[] {
  const [old, next] = [before?.twilightState ?? null, after.twilightState]
  if (old === next) return []
  const queries: Compilable[] = []
  const id = after.id
  const drafts = (state: Twilight | null) => [
    { draft: 'reference' as const, hands: state?.hands, keeps: state?.keeps ?? [] },
    { draft: 'splice' as const, hands: state?.splice?.hands, keeps: state?.splice?.keeps ?? [] },
  ]
  const [was, is] = [drafts(old), drafts(next)]
  is.forEach(({ draft, hands, keeps }, i) => {
    const before = was[i]!
    if (before.hands !== hands) {
      if (before.hands) queries.push(db.deleteFrom('twilight_dealt').where('game_id', '=', id).where('draft', '=', draft))
      const rows = (hands ?? []).flatMap((hand, h) => hand.map((card, position) => ({ game_id: id, draft, hand: h, position, card })))
      queries.push(...chunked(rows).map((chunk) => db.insertInto('twilight_dealt').values(chunk)))
    }
    if (before.keeps !== keeps) {
      const differs = keeps.findIndex((k, p) => k !== before.keeps[p])
      const kept = differs < 0 ? keeps.length : differs
      if (before.keeps.length > kept) queries.push(db.deleteFrom('twilight_keep').where('game_id', '=', id).where('draft', '=', draft).where('position', '>=', kept))
      const rows = keeps.slice(kept).map((k, p) => ({ game_id: id, draft, position: kept + p, player_id: k.playerId, card: k.card, made_by: k.madeBy }))
      queries.push(...chunked(rows).map((chunk) => db.insertInto('twilight_keep').values(chunk)))
    }
  })
  if (old?.assignments !== next?.assignments) {
    if (old) queries.push(db.deleteFrom('twilight_assignment').where('game_id', '=', id))
    const rows = Object.entries(next?.assignments ?? {}).map(([player_id, a]) => ({ game_id: id, player_id, priority_card: a.priority, home_card: a.home, units_card: a.units }))
    queries.push(...chunked(rows).map((chunk) => db.insertInto('twilight_assignment').values(chunk)))
  }
  if (old?.rankings !== next?.rankings) {
    if (old) queries.push(db.deleteFrom('twilight_king_rank').where('game_id', '=', id))
    const rows = Object.entries(next?.rankings ?? {}).flatMap(([player_id, kings]) => kings.map((king_id, i) => ({ game_id: id, player_id, rank: i + 1, king_id })))
    queries.push(...chunked(rows).map((chunk) => db.insertInto('twilight_king_rank').values(chunk)))
  }
  if (old?.starting !== next?.starting) {
    if (old) queries.push(db.deleteFrom('twilight_starting').where('game_id', '=', id))
    const rows = Object.entries(next?.starting ?? {}).flatMap(([player_id, cards]) => cards.map((card, position) => ({ game_id: id, player_id, position, card })))
    queries.push(...chunked(rows).map((chunk) => db.insertInto('twilight_starting').values(chunk)))
  }
  if (old?.objectives !== next?.objectives) {
    if (old) queries.push(db.deleteFrom('twilight_objective').where('game_id', '=', id))
    queries.push(...chunked((next?.objectives ?? []).map((objective, position) => ({ game_id: id, position, objective }))).map((chunk) => db.insertInto('twilight_objective').values(chunk)))
  }
  return queries
}

function buildQueries(db: Db, before: Game, after: Game): Compilable[] {
  if (before.build === after.build) return []
  const queries: Compilable[] = []
  const [old, next] = [before.build, after.build]
  const redealt = old?.hands !== next?.hands
  if (redealt && old) queries.push(db.deleteFrom('hand_tile').where('game_id', '=', after.id))
  if (redealt && next) {
    const rows = [...next.hands.flatMap((hand, i) => hand.map((tile, position) => ({ hand: i, position, tile }))), ...next.extras.map((tile, position) => ({ hand: null, position, tile }))]
    queries.push(...chunked(rows.map((row) => ({ game_id: after.id, ...row }))).map((chunk) => db.insertInto('hand_tile').values(chunk)))
  }
  const [had, has] = [old?.placements ?? [], next?.placements ?? []]
  const differs = has.findIndex((p, i) => p !== had[i])
  const kept = differs < 0 ? has.length : differs
  if (had.length > kept) queries.push(db.deleteFrom('placement').where('game_id', '=', after.id).where('position', '>=', kept))
  const rows = has.slice(kept).map((p, i) => {
    const [q, r] = p.key.split(',').map(Number) as [number, number]
    return { game_id: after.id, position: kept + i, q, r, tile: p.tile, player_id: p.playerId, automatic: flag(p.automatic), by_organiser: flag(p.byOrganiser), placed_by_name: p.placedByName }
  })
  queries.push(...chunked(rows).map((chunk) => db.insertInto('placement').values(chunk)))
  return queries
}

function recordQueries(db: Db, before: Game, after: Game): Compilable[] {
  if (before.records === after.records) return []
  const differs = after.records.findIndex((r, i) => r !== before.records[i])
  const kept = differs < 0 ? after.records.length : differs
  const queries: Compilable[] = []
  if (before.records.length > kept) queries.push(db.deleteFrom('play_record').where('game_id', '=', after.id).where('position', '>=', kept))
  const added = after.records.slice(kept)
  const rows = added.map((r) => ({ game_id: after.id, position: r.position, kind: r.kind, card: r.card, from_card: r.fromCard, description: r.description, refers_to: r.refersTo, request_id: r.requestId, recorded_by: r.recordedBy, recorded_by_name: r.recordedByName, recorded_at: r.recordedAt }))
  const players = added.flatMap((r) => r.players.map((p) => ({ game_id: after.id, position: r.position, player_id: p.playerId, role: p.role, points: p.points })))
  queries.push(...chunked(rows).map((chunk) => db.insertInto('play_record').values(chunk)))
  queries.push(...chunked(players).map((chunk) => db.insertInto('play_record_player').values(chunk)))
  return queries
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
  const play = playState(game)
  return {
    organiser_id: game.organiserId,
    title: game.title,
    planned_date: game.plannedDate,
    note: game.note,
    seat_mode: game.seatMode,
    colour_mode: game.colourMode,
    speaker_mode: game.speakerMode,
    system_mode: game.systemMode,
    map_visibility: game.mapVisibility,
    hand_mode: game.handMode,
    victory_points: game.victoryPoints,
    play_counter: game.playCounter,
    play_round: play?.round ?? null,
    play_winner_id: play?.winner ?? null,
    layout_slug: game.layoutSlug,
    map_revealed: flag(game.mapRevealed),
    build_closed: flag(game.build?.closed ?? false),
    speaker_player_id: game.speakerPlayerId,
    stage: game.stage,
    setup: game.setup,
    milty_slice_count: game.milty?.sliceCount ?? null,
    milty_pool_size: game.milty?.poolSize ?? null,
    milty_bans: game.milty ? flag(game.milty.bans) : null,
    milty_source: game.milty?.source ?? null,
    milty_order: game.milty?.orderMode ?? null,
    milty_style: game.milty?.style ?? null,
    mode: game.mode,
    twilight_dealing: game.twilight?.dealing ?? null,
    twilight_packs: game.twilight?.packCount ?? null,
  }
}

function mapRows(db: Db, game: Game): Compilable[] {
  if (!game.map) return []
  const key = { game_id: game.id }
  return [
    db.insertInto('game_map').values({ ...key, name: game.map.name ?? null, ...optionRow(game.map.options) }),
    ...chunked(spaceRows(game.map).map((row) => ({ ...key, ...row }))).map((rows) => db.insertInto('game_map_space').values(rows)),
    ...chunked(weightRows(game.map.weights).map((row) => ({ ...key, ...row }))).map((rows) => db.insertInto('game_map_weight').values(rows)),
  ]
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

const pickOrder = (game: Game | null) => game?.draftState?.order ?? game?.twilightState?.order ?? []

function playerRow(game: Game, p: Player) {
  const index = pickOrder(game).indexOf(p.id)
  const pickPosition = index >= 0 ? index : null
  return {
    id: p.id,
    game_id: game.id,
    name: p.name,
    seat: p.seat,
    link_version: p.linkVersion,
    is_organiser: 0,
    joined_after_bans: flag(p.joinedAfterBans),
    pick_position: pickPosition,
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
            king_id: p.result.kingId,
            home_id: p.result.homeId,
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

export async function connectable(db: Db, gameId: string) {
  const [game, players] = await Promise.all([
    db.selectFrom('game').select(['id', 'organiser_id']).where('id', '=', gameId).executeTakeFirst(),
    db.selectFrom('player').select(['id', 'link_version']).where('game_id', '=', gameId).execute(),
  ])
  return game ? { id: game.id, organiserId: game.organiser_id, players: players.map((p) => ({ id: p.id, linkVersion: p.link_version })) } : null
}
