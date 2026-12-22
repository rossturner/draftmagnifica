import { assignColours } from '../draft/assign.ts'
import type { Actor } from '../draft/game.ts'
import { availableColours, factionPool } from '../draft/limits.ts'
import { type Catalogue, type Chance, type Game, GameError, type Milty, type MiltyPick, type MiltyPickInput, type MiltySettings, type Result, type Settings, shuffle } from '../draft/model.ts'
import { expansionsIn } from '../draft/map.ts'
import { drawableFrom } from '../map/tiles.ts'
import { keepPassing, resized } from './make.ts'
import { readSlices } from './paste.ts'
import { checkRules, legendary, ruleNames, rulesForSlices, type SliceRules } from './rules.ts'
import { inPlay, playLocked } from '../play/locked.ts'
import { type Board, makeBoard, rerollShared, rerollSliceOn, sharedFails } from './shared.ts'
import { everyPickMade, pickOf } from './picks.ts'
import { miltyPlayers } from './slots.ts'
import { NUCLEUS_MOST_LEGENDARY, sliceKeys, sliceSize, styleFits, styleRules } from './styles.ts'
import { maxSlices } from './tiers.ts'
import { kingById, kings } from '../twilight/cards.ts'
import { isTwilight, packState, raisedPacks } from '../twilight/draft.ts'

export const kindsOf = (game: Pick<Settings, 'mode'>): readonly MiltyPick['kind'][] => (isTwilight(game) ? ['slice', 'pack', 'king'] : ['faction', 'slice', 'seat'])

const emptyState = (slices: string[][], fixed: Record<string, string>): Milty => ({ slices, fixed, pool: [], order: [], picks: [] })
const sameRules = (a: SliceRules, b: SliceRules) => ruleNames.every((name) => a[name] === b[name])
const sameSlices = (a: readonly string[][], b: readonly string[][]) => a.length === b.length && a.every((slice, i) => slice.join() === b[i]!.join())
const sameFixed = (a: Record<string, string>, b: Record<string, string>) => Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([key, tile]) => b[key] === tile)

export function checkMilty(settings: Settings, playerCount: number, catalogue: Catalogue): void {
  const m = settings.milty
  if (!m) throw new GameError('invalid', 'Choose the Milty draft settings.')
  if (!settings.expansionIds.includes('pok')) throw new GameError('invalid', 'A Milty draft needs Prophecy of Kings.')
  if (!miltyPlayers(playerCount)) throw new GameError('invalid', 'A Milty draft is for 4 to 8 players.', 'players')
  if (!styleFits(m.style, playerCount)) throw new GameError('invalid', 'A Nucleus draft is for 6 or 8 players.', 'players')
  if (playerCount === 4 && !settings.expansionIds.includes('te')) throw new GameError('invalid', 'A Milty draft for 4 players needs Thunder’s Edge.')
  const most = factionPool(settings.expansionIds, catalogue).length
  if (!isTwilight(settings) && (!Number.isInteger(m.poolSize) || m.poolSize < playerCount || m.poolSize > most)) throw new GameError('invalid', `The faction pool can hold ${playerCount} to ${most} factions.`, 'poolSize')
  const slices = maxSlices(expansionsIn(settings), m.style, playerCount)
  if (m.source === 'random' && (!Number.isInteger(m.sliceCount) || m.sliceCount < playerCount || m.sliceCount > slices)) {
    throw new GameError('invalid', `These expansions allow ${playerCount} to ${slices} slices.`, 'sliceCount')
  }
  if (settings.colourMode === 'players') throw new GameError('invalid', 'Players cannot choose colours in a Milty draft yet.')
  checkRules(styleRules(m.style, m.rules))
}

function pastedSlices(game: Game, pasted: string): string[][] {
  const expansions = expansionsIn(game)
  const size = sliceSize(game.milty!.style)
  const read = readSlices(pasted, expansions, size)
  if ('line' in read) throw new GameError('invalid', read.message, 'pasted')
  if (read.slices.length > Math.floor(drawableFrom(expansions).length / size)) throw new GameError('invalid', 'That is more slices than the tiles allow.', 'pasted')
  return read.slices
}

const enoughPasted = (game: Game, slices: readonly string[][]) => {
  if (slices.length < game.players.length) throw new GameError('invalid', `Paste at least ${game.players.length} slices, one for each player.`, 'pasted')
}

function sharedFor(game: Game, board: Board, chance: Chance): Board {
  const m = game.milty!
  if (m.source === 'random') return rerollShared(m.style, game.players.length, board, expansionsIn(game), m.rules, chance)
  const legendaries = board.slices.flat().filter(legendary).length
  if (m.style === 'nucleus' && legendaries > NUCLEUS_MOST_LEGENDARY) throw new GameError('invalid', `The pasted slices hold ${legendaries} legendary planets. A Nucleus map has at most ${NUCLEUS_MOST_LEGENDARY}. Paste slices with fewer.`, 'pasted')
  if (m.style === 'eq' && legendaries > m.rules.maxLegendary) throw new GameError('invalid', `The pasted slices hold ${legendaries} legendary planets, and the slice rules allow at most ${m.rules.maxLegendary}. Paste slices with fewer, or allow more in the slice rules.`, 'pasted')
  try {
    return rerollShared(m.style, game.players.length, board, expansionsIn(game), m.rules, chance)
  } catch (error) {
    if (!(error instanceof GameError)) throw error
    if (error.field === 'count') throw new GameError(error.code, 'Too few systems are left for the shared systems. Paste fewer slices.', 'pasted')
    throw error.field === 'rules' ? new GameError(error.code, error.message, 'pasted') : error
  }
}

function settled(game: Game, state: Milty, slices: string[][], redraw: boolean, chance: Chance): Milty {
  const m = game.milty!
  const board: Board = { slices, fixed: state.fixed }
  const made = !redraw && sharedFails(m.style, game.players.length, board, m.rules).length === 0 ? board : sharedFor(game, board, chance)
  const [keptSlices, keptFixed] = [sameSlices(made.slices, state.slices), sameFixed(made.fixed, state.fixed)]
  return keptSlices && keptFixed ? state : { ...state, slices: keptSlices ? state.slices : made.slices, fixed: keptFixed ? state.fixed : made.fixed }
}

const freshPasted = (game: Game, slices: string[][], chance: Chance) => emptyState(slices, sharedFor(game, { slices, fixed: {} }, chance).fixed)

export function reslice(before: Game | null, given: Game, pasted: string | null | undefined, chance: Chance): Game {
  if (given.setup !== 'milty') return given.draftState ? { ...given, draftState: null } : given
  const m = { ...given.milty!, rules: styleRules(given.milty!.style, given.milty!.rules) }
  const after = { ...given, milty: m }
  const expansions = expansionsIn(after)
  const kept = before?.setup === 'milty' && before.draftState ? before.draftState : null
  const restyled = !!kept && before!.milty!.style !== m.style
  const fresh = !kept || restyled || expansionsIn(before!).join() !== expansions.join() || before!.milty!.source !== m.source
  const moved = before?.players.length !== after.players.length
  if (m.source === 'pasted') {
    if (!fresh && pasted == null) {
      enoughPasted(after, kept!.slices)
      return { ...after, milty: { ...m, sliceCount: kept!.slices.length }, draftState: settled(after, kept!, kept!.slices, moved, chance) }
    }
    if (restyled && pasted == null && before!.milty!.source === 'pasted') throw new GameError('invalid', `Paste the slices again, with ${sliceSize(m.style)} systems on each line.`, 'pasted')
    const slices = pastedSlices(after, pasted ?? '')
    enoughPasted(after, slices)
    const draftState = kept && !fresh && sameSlices(kept.slices, slices) ? settled(after, kept, kept.slices, moved, chance) : freshPasted(after, slices, chance)
    return { ...after, milty: { ...m, sliceCount: slices.length }, draftState }
  }
  if (fresh) {
    const board = makeBoard(m.style, after.players.length, m.sliceCount, expansions, m.rules, chance)
    return { ...after, draftState: emptyState(board.slices, board.fixed) }
  }
  const sliceRules = rulesForSlices(m.style, m.rules)
  const used = new Set(Object.values(kept!.fixed))
  let slices = kept!.slices
  if (!sameRules(before!.milty!.rules, m.rules)) slices = keepPassing(slices, expansions, sliceRules, chance, m.style, used)
  if (slices.length !== m.sliceCount) slices = resized(slices, m.sliceCount, expansions, sliceRules, chance, m.style, used)
  return { ...after, draftState: settled(after, kept!, slices, moved, chance) }
}

export function raisedFor<T extends Settings>(settings: T, count: number): T {
  const m = settings.milty
  if (settings.setup !== 'milty' || !m) return settings
  const twilight = raisedPacks(settings, count)
  if (m.sliceCount >= count && m.poolSize >= count && twilight === settings.twilight) return settings
  return { ...settings, twilight, milty: { ...m, sliceCount: Math.max(m.sliceCount, count), poolSize: Math.max(m.poolSize, count) } }
}

export function checkMiltyCount(count: number): void {
  if (!miltyPlayers(count)) throw new GameError('invalid', 'A Milty draft is for 4 to 8 players. Choose another setup first.')
}

export function resizedFor(game: Game, catalogue: Catalogue, chance: Chance): Game {
  if (game.setup !== 'milty') return game
  const count = game.players.length
  const m = game.milty!
  const raised = raisedFor(game, count)
  const milty: MiltySettings = raised.milty!
  checkMilty({ ...game, milty }, count, catalogue)
  const state = game.draftState!
  if (m.source === 'pasted') enoughPasted(game, state.slices)
  const sized = m.source === 'random' && milty.sliceCount !== m.sliceCount
  const slices = sized ? resized(state.slices, milty.sliceCount, expansionsIn(game), rulesForSlices(m.style, m.rules), chance, m.style, new Set(Object.values(state.fixed))) : state.slices
  const grown = { ...game, milty, twilight: raised.twilight }
  return { ...grown, draftState: settled(grown, state, slices, true, chance) }
}

function inSetup(game: Game) {
  if (game.setup !== 'milty' || !game.draftState) throw new GameError('conflict', 'This game does not use a Milty draft.')
  if (game.stage !== 'setting_up') throw new GameError('conflict', 'The draft has already started. Restart it to change the slices.')
}

export function rerollSlices(game: Game, slice: number | null, chance: Chance): Game {
  inSetup(game)
  const m = game.milty!
  if (m.source === 'pasted') throw new GameError('conflict', 'Pasted slices are used as they are.')
  const state = game.draftState!
  if (slice !== null && !(Number.isInteger(slice) && slice >= 0 && slice < state.slices.length)) throw new GameError('invalid', 'That slice is not in this game.')
  const expansions = expansionsIn(game)
  const players = game.players.length
  const made = slice === null ? makeBoard(m.style, players, m.sliceCount, expansions, m.rules, chance) : rerollSliceOn(m.style, players, { slices: state.slices, fixed: state.fixed }, slice, expansions, m.rules, chance)
  return { ...game, draftState: { ...state, slices: made.slices, fixed: sameFixed(made.fixed, state.fixed) ? state.fixed : made.fixed } }
}

export function rerollSharedSystems(game: Game, chance: Chance): Game {
  inSetup(game)
  if (game.milty!.style === 'milty') throw new GameError('conflict', 'This game has no shared systems.')
  const state = game.draftState!
  return { ...game, draftState: { ...state, fixed: sharedFor(game, { slices: state.slices, fixed: state.fixed }, chance).fixed } }
}

export function setSliceRules(game: Game, rules: SliceRules, chance: Chance): Game {
  inSetup(game)
  checkRules(styleRules(game.milty!.style, rules))
  return reslice(game, { ...game, milty: { ...game.milty!, rules } }, null, chance)
}

export function pickTurn(game: Game): { playerId: string; position: number } | null {
  const state = game.draftState
  if (game.setup !== 'milty' || !state || game.stage !== 'picking') return null
  const count = state.order.length
  const position = state.picks.length
  if (position >= count * 3) return null
  const round = Math.floor(position / count)
  const i = position % count
  return { playerId: state.order[round % 2 === 0 ? i : count - 1 - i]!, position }
}

export function miltySeat(game: Game, playerId: string): number | null {
  if (isTwilight(game)) return game.stage === 'ready' ? game.players.find((p) => p.id === playerId)!.seat - 1 : null
  const pick = pickOf(game, playerId, 'seat')
  return pick?.kind === 'seat' ? pick.seat : null
}

export function joinedTiles(game: Game): Record<string, string> {
  const state = game.draftState
  const players = game.players.length
  if (!state || !miltyPlayers(players)) return {}
  const style = game.milty?.style ?? 'milty'
  const tiles: Record<string, string> = game.stage === 'setting_up' ? {} : { ...state.fixed }
  for (const player of game.players) {
    const seat = miltySeat(game, player.id)
    const slice = pickOf(game, player.id, 'slice')
    if (seat === null || slice?.kind !== 'slice') continue
    sliceKeys(style, players, seat).forEach((key, i) => { tiles[key] = state.slices[slice.slice]![i]! })
  }
  return tiles
}

export function drawPool(game: Game, catalogue: Catalogue, chance: Chance): Game {
  const banned = new Set(game.players.flatMap((p) => (p.ban?.factionId ? [p.ban.factionId] : [])))
  const free = factionPool(game.expansionIds, catalogue).filter((id) => !banned.has(id))
  return settle({ ...game, stage: 'picking', draftState: { ...game.draftState!, pool: shuffle(free, chance).slice(0, game.milty!.poolSize) } }, catalogue, chance)
}

export function startMilty(game: Game, catalogue: Catalogue, chance: Chance): Game {
  checkMilty(game, game.players.length, catalogue)
  const bySeat = [...game.players].sort((a, b) => a.seat - b.seat)
  const order = (game.milty!.orderMode === 'manual' ? bySeat : shuffle(game.players, chance)).map((p) => p.id)
  const begun: Game = { ...game, speakerPlayerId: null, draftState: { ...game.draftState!, order, pool: [], picks: [] } }
  if (isTwilight(game)) return settle({ ...begun, stage: 'picking', twilightState: packState(game.expansionIds, game.twilight!.packCount ?? game.players.length, game.twilight!.dealing, chance) }, catalogue, chance)
  return game.milty!.bans ? { ...begun, stage: 'banning' } : drawPool(begun, catalogue, chance)
}

function available(game: Game, pick: MiltyPickInput): boolean {
  const state = game.draftState!
  const taken = (test: (p: MiltyPick) => boolean) => state.picks.some(test)
  if (pick.kind === 'faction') return state.pool.includes(pick.factionId) && !taken((p) => p.kind === 'faction' && p.factionId === pick.factionId)
  if (pick.kind === 'slice') return Number.isInteger(pick.slice) && pick.slice >= 0 && pick.slice < state.slices.length && !taken((p) => p.kind === 'slice' && p.slice === pick.slice)
  if (pick.kind === 'pack') return Number.isInteger(pick.pack) && pick.pack >= 0 && pick.pack < game.twilightState!.hands.length && !taken((p) => p.kind === 'pack' && p.pack === pick.pack)
  if (pick.kind === 'king') return kingById.has(pick.kingId) && !taken((p) => p.kind === 'king' && p.kingId === pick.kingId)
  return Number.isInteger(pick.seat) && pick.seat >= 0 && pick.seat < game.players.length && !taken((p) => p.kind === 'seat' && p.seat === pick.seat)
}

const kinds: Record<MiltyPick['kind'], string> = { faction: 'a faction', slice: 'a slice', seat: 'a seat', pack: 'a pack', king: 'a King' }

export function pickMilty(game: Game, actor: Actor, position: number, pick: MiltyPickInput, catalogue: Catalogue, chance: Chance): Game {
  const turn = pickTurn(game)
  if (!turn) throw new GameError('conflict', 'Players are not picking at the moment.')
  if (!kindsOf(game).includes(pick.kind)) throw new GameError('conflict', 'That cannot be picked in this game.')
  if (position !== turn.position) throw new GameError('conflict', 'Another pick has been made since you opened this page. Check the draft and choose again.')
  if (!actor.organiser && actor.playerId !== turn.playerId) throw new GameError('conflict', 'It is not your turn to pick.')
  if (pickOf(game, turn.playerId, pick.kind)) throw new GameError('conflict', `This player already has ${kinds[pick.kind]}.`)
  if (!available(game, pick)) throw new GameError('conflict', 'Another player has taken that.')
  const picks = [...game.draftState!.picks, { ...pick, playerId: turn.playerId, madeBy: actor.playerId === turn.playerId ? 'player' as const : 'organiser' as const }]
  const next = { ...game, draftState: { ...game.draftState!, picks } }
  return settle(next, catalogue, chance)
}

function optionsFor(game: Game, playerId: string): MiltyPickInput[] {
  const state = game.draftState!
  const had = new Set(state.picks.filter((p) => p.playerId === playerId).map((p) => p.kind))
  const out: MiltyPickInput[] = []
  const all: Record<MiltyPick['kind'], () => MiltyPickInput[]> = {
    faction: () => state.pool.map((factionId) => ({ kind: 'faction' as const, factionId })),
    slice: () => state.slices.map((_, slice) => ({ kind: 'slice' as const, slice })),
    seat: () => game.players.map((_, seat) => ({ kind: 'seat' as const, seat })),
    pack: () => game.twilightState!.hands.map((_, pack) => ({ kind: 'pack' as const, pack })),
    king: () => kings.map((k) => ({ kind: 'king' as const, kingId: k.id })),
  }
  for (const kind of kindsOf(game)) if (!had.has(kind)) out.push(...all[kind]().filter((p) => available(game, p)))
  return out
}

function settle(game: Game, catalogue: Catalogue, chance: Chance): Game {
  for (;;) {
    if (everyPickMade(game)) return isTwilight(game) ? game : finishMilty(game, catalogue, chance)
    const turn = pickTurn(game)
    if (!turn) return game
    const options = optionsFor(game, turn.playerId)
    if (options.length !== 1) return game
    game = { ...game, draftState: { ...game.draftState!, picks: [...game.draftState!.picks, { ...options[0]!, playerId: turn.playerId, madeBy: 'site' as const }] } }
  }
}

function finishMilty(game: Game, catalogue: Catalogue, chance: Chance): Game {
  const seated = game.players.map((p) => {
    const faction = pickOf(game, p.id, 'faction')
    const factionId = faction?.kind === 'faction' ? faction.factionId : null
    const result: Result = { factionId, colourId: null, kingId: null, homeId: null, rankReceived: null, drawPosition: null, priorityPosition: null, byOrganiser: faction?.madeBy === 'organiser' }
    return { ...p, seat: miltySeat(game, p.id)! + 1, result }
  })
  const colours = assignColours(
    game.colourMode,
    shuffle(seated, chance).map((p) => ({ id: p.id, seat: p.seat, factionId: p.result.factionId!, ranking: [] })),
    availableColours(game.expansionIds, game.players.length, catalogue),
    catalogue,
    chance,
  )
  const players = seated.map((p) => ({ ...p, result: { ...p.result, colourId: colours.get(p.id)! } }))
  return { ...game, players, speakerPlayerId: players.find((p) => p.seat === 1)!.id, stage: 'ready' }
}

function takeBackRefusal(game: Game, actor: Actor): GameError | null {
  const last = game.draftState?.picks.findLast((p) => p.madeBy !== 'site')
  if (game.setup !== 'milty' || !last || (game.stage !== 'picking' && game.stage !== 'ready')) return new GameError('conflict', 'There is no pick to take back.')
  if (inPlay(game)) return playLocked()
  if (isTwilight(game) && (game.stage === 'ready' || Object.keys(game.twilightState!.assignments).length > 0)) return new GameError('conflict', 'Cards have been assigned, so picks cannot be taken back. Restart the draft to pick again.')
  if (!actor.organiser && last.playerId !== actor.playerId) return new GameError('conflict', 'Another player has picked since then.')
  return null
}

export const canTakeBack = (game: Game, actor: Actor) => takeBackRefusal(game, actor) === null

export function takeBackPick(game: Game, actor: Actor, position: number): Game {
  const refusal = takeBackRefusal(game, actor)
  if (refusal) throw refusal
  const state = game.draftState!
  if (position !== state.picks.length) throw new GameError('conflict', 'Another pick has been made since you opened this page. Check the draft and try again.')
  const reopened: Game = game.stage === 'ready' ? { ...game, stage: 'picking', speakerPlayerId: null, mapRevealed: false, players: game.players.map((p) => ({ ...p, result: null })) } : game
  return { ...reopened, draftState: { ...state, picks: state.picks.slice(0, state.picks.findLastIndex((p) => p.madeBy !== 'site')) } }
}
