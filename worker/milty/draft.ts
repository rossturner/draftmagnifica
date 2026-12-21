import { assignColours } from '../draft/assign.ts'
import type { Actor } from '../draft/game.ts'
import { availableColours, factionPool } from '../draft/limits.ts'
import { type Catalogue, type Chance, type Game, GameError, type Milty, type MiltyPick, type MiltyPickInput, type MiltySettings, type Result, type Settings, shuffle } from '../draft/model.ts'
import { expansionsIn } from '../draft/map.ts'
import { drawableFrom } from '../map/tiles.ts'
import { keepPassing, makeSlices, rerollSlice, resized } from './make.ts'
import { readSlices } from './paste.ts'
import { checkRules, ruleNames, type SliceRules } from './rules.ts'
import { inPlay, playLocked } from '../play/state.ts'
import { miltyPlayers, slotsOf } from './slots.ts'
import { maxSlices } from './tiers.ts'

const emptyState = (slices: string[][]): Milty => ({ slices, pool: [], order: [], picks: [] })
const sameRules = (a: SliceRules, b: SliceRules) => ruleNames.every((name) => a[name] === b[name])
const sameSlices = (a: readonly string[][], b: readonly string[][]) => a.length === b.length && a.every((slice, i) => slice.join() === b[i]!.join())

export function checkMilty(settings: Settings, playerCount: number, catalogue: Catalogue): void {
  const m = settings.milty
  if (!m) throw new GameError('invalid', 'Choose the Milty draft settings.')
  if (!settings.expansionIds.includes('pok')) throw new GameError('invalid', 'A Milty draft needs Prophecy of Kings.')
  if (!miltyPlayers(playerCount)) throw new GameError('invalid', 'A Milty draft is for 4 to 8 players.', 'players')
  if (playerCount === 4 && !settings.expansionIds.includes('te')) throw new GameError('invalid', 'A Milty draft for 4 players needs Thunder’s Edge.')
  const most = factionPool(settings.expansionIds, catalogue).length
  if (!Number.isInteger(m.poolSize) || m.poolSize < playerCount || m.poolSize > most) throw new GameError('invalid', `The faction pool can hold ${playerCount} to ${most} factions.`, 'poolSize')
  const slices = maxSlices(expansionsIn(settings))
  if (m.source === 'random' && (!Number.isInteger(m.sliceCount) || m.sliceCount < playerCount || m.sliceCount > slices)) {
    throw new GameError('invalid', `These expansions allow ${playerCount} to ${slices} slices.`, 'sliceCount')
  }
  if (settings.colourMode === 'players') throw new GameError('invalid', 'Players cannot choose colours in a Milty draft yet.')
  checkRules(m.rules)
}

function pastedSlices(game: Game, pasted: string): string[][] {
  const expansions = expansionsIn(game)
  const read = readSlices(pasted, expansions)
  if ('line' in read) throw new GameError('invalid', read.message, 'pasted')
  if (read.slices.length > Math.floor(drawableFrom(expansions).length / 5)) throw new GameError('invalid', 'That is more slices than the tiles allow.', 'pasted')
  return read.slices
}

const enoughPasted = (game: Game, slices: readonly string[][]) => {
  if (slices.length < game.players.length) throw new GameError('invalid', `Paste at least ${game.players.length} slices, one for each player.`, 'pasted')
}

export function reslice(before: Game | null, after: Game, pasted: string | null | undefined, chance: Chance): Game {
  if (after.setup !== 'milty') return after.draftState ? { ...after, draftState: null } : after
  const m = after.milty!
  const expansions = expansionsIn(after)
  const kept = before?.setup === 'milty' && before.draftState ? before.draftState : null
  const fresh = !kept || expansionsIn(before!).join() !== expansions.join() || before!.milty!.source !== m.source
  if (m.source === 'pasted') {
    if (!fresh && pasted == null) {
      enoughPasted(after, kept!.slices)
      return { ...after, milty: { ...m, sliceCount: kept!.slices.length }, draftState: kept }
    }
    const slices = pastedSlices(after, pasted ?? '')
    enoughPasted(after, slices)
    const draftState = kept && sameSlices(kept.slices, slices) ? kept : emptyState(slices)
    return { ...after, milty: { ...m, sliceCount: slices.length }, draftState }
  }
  if (fresh) return { ...after, draftState: emptyState(makeSlices(m.sliceCount, expansions, m.rules, chance)) }
  let slices = kept!.slices
  if (!sameRules(before!.milty!.rules, m.rules)) slices = keepPassing(slices, expansions, m.rules, chance)
  if (slices.length !== m.sliceCount) slices = resized(slices, m.sliceCount, expansions, m.rules, chance)
  return { ...after, draftState: sameSlices(slices, kept!.slices) ? kept : { ...kept!, slices } }
}

export function raisedFor<T extends Settings>(settings: T, count: number): T {
  const m = settings.milty
  if (settings.setup !== 'milty' || !m || (m.sliceCount >= count && m.poolSize >= count)) return settings
  return { ...settings, milty: { ...m, sliceCount: Math.max(m.sliceCount, count), poolSize: Math.max(m.poolSize, count) } }
}

export function checkMiltyCount(count: number): void {
  if (!miltyPlayers(count)) throw new GameError('invalid', 'A Milty draft is for 4 to 8 players. Choose another setup first.')
}

export function grownFor(game: Game, catalogue: Catalogue, chance: Chance): Game {
  if (game.setup !== 'milty') return game
  const count = game.players.length
  const m = game.milty!
  const milty: MiltySettings = raisedFor(game, count).milty!
  checkMilty({ ...game, milty }, count, catalogue)
  if (m.source === 'pasted') enoughPasted(game, game.draftState!.slices)
  if (milty.sliceCount === m.sliceCount && milty.poolSize === m.poolSize) return game
  const slices = m.source === 'random' ? resized(game.draftState!.slices, milty.sliceCount, expansionsIn(game), m.rules, chance) : game.draftState!.slices
  return { ...game, milty, draftState: slices === game.draftState!.slices ? game.draftState : { ...game.draftState!, slices } }
}

function inSetup(game: Game) {
  if (game.setup !== 'milty' || !game.draftState) throw new GameError('conflict', 'This game does not use a Milty draft.')
  if (game.stage !== 'setting_up') throw new GameError('conflict', 'The draft has already started. Restart it to change the slices.')
}

export function rerollSlices(game: Game, slice: number | null, chance: Chance): Game {
  inSetup(game)
  const m = game.milty!
  if (m.source === 'pasted') throw new GameError('conflict', 'Pasted slices are used as they are.')
  const slices = game.draftState!.slices
  if (slice !== null && !(Number.isInteger(slice) && slice >= 0 && slice < slices.length)) throw new GameError('invalid', 'That slice is not in this game.')
  const expansions = expansionsIn(game)
  const made = slice === null ? makeSlices(m.sliceCount, expansions, m.rules, chance) : rerollSlice(slices, slice, expansions, m.rules, chance)
  return { ...game, draftState: { ...game.draftState!, slices: made } }
}

export function setSliceRules(game: Game, rules: SliceRules, chance: Chance): Game {
  inSetup(game)
  checkRules(rules)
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

const pickOf = (game: Game, playerId: string, kind: MiltyPick['kind']) => game.draftState?.picks.find((p) => p.playerId === playerId && p.kind === kind)

export function miltySeat(game: Game, playerId: string): number | null {
  const pick = pickOf(game, playerId, 'seat')
  return pick?.kind === 'seat' ? pick.seat : null
}

export function joinedTiles(game: Game): Record<string, string> {
  const state = game.draftState
  if (!state || !miltyPlayers(game.players.length)) return {}
  const slots = slotsOf(game.players.length)
  const tiles: Record<string, string> = {}
  for (const player of game.players) {
    const seat = pickOf(game, player.id, 'seat')
    const slice = pickOf(game, player.id, 'slice')
    if (seat?.kind !== 'seat' || slice?.kind !== 'slice') continue
    slots[seat.seat]!.forEach((key, slot) => { tiles[key] = state.slices[slice.slice]![slot]! })
  }
  return tiles
}

export function drawPool(game: Game, catalogue: Catalogue, chance: Chance): Game {
  const banned = new Set(game.players.flatMap((p) => (p.ban?.factionId ? [p.ban.factionId] : [])))
  const free = factionPool(game.expansionIds, catalogue).filter((id) => !banned.has(id))
  return { ...game, stage: 'picking', draftState: { ...game.draftState!, pool: shuffle(free, chance).slice(0, game.milty!.poolSize) } }
}

export function startMilty(game: Game, catalogue: Catalogue, chance: Chance): Game {
  checkMilty(game, game.players.length, catalogue)
  const bySeat = [...game.players].sort((a, b) => a.seat - b.seat)
  const order = (game.milty!.orderMode === 'manual' ? bySeat : shuffle(game.players, chance)).map((p) => p.id)
  const begun: Game = { ...game, speakerPlayerId: null, draftState: { ...game.draftState!, order, pool: [], picks: [] } }
  return game.milty!.bans ? { ...begun, stage: 'banning' } : drawPool(begun, catalogue, chance)
}

function available(game: Game, pick: MiltyPickInput): boolean {
  const state = game.draftState!
  const taken = (test: (p: MiltyPick) => boolean) => state.picks.some(test)
  if (pick.kind === 'faction') return state.pool.includes(pick.factionId) && !taken((p) => p.kind === 'faction' && p.factionId === pick.factionId)
  if (pick.kind === 'slice') return Number.isInteger(pick.slice) && pick.slice >= 0 && pick.slice < state.slices.length && !taken((p) => p.kind === 'slice' && p.slice === pick.slice)
  return Number.isInteger(pick.seat) && pick.seat >= 0 && pick.seat < game.players.length && !taken((p) => p.kind === 'seat' && p.seat === pick.seat)
}

const kinds: Record<MiltyPick['kind'], string> = { faction: 'a faction', slice: 'a slice', seat: 'a seat' }

export function pickMilty(game: Game, actor: Actor, position: number, pick: MiltyPickInput, catalogue: Catalogue, chance: Chance): Game {
  const turn = pickTurn(game)
  if (!turn) throw new GameError('conflict', 'Players are not picking at the moment.')
  if (position !== turn.position) throw new GameError('conflict', 'Another pick has been made since you opened this page. Check the draft and choose again.')
  if (!actor.organiser && actor.playerId !== turn.playerId) throw new GameError('conflict', 'It is not your turn to pick.')
  if (pickOf(game, turn.playerId, pick.kind)) throw new GameError('conflict', `This player already has ${kinds[pick.kind]}.`)
  if (!available(game, pick)) throw new GameError('conflict', 'Another player has taken that.')
  const picks = [...game.draftState!.picks, { ...pick, playerId: turn.playerId, byOrganiser: actor.playerId !== turn.playerId }]
  const next = { ...game, draftState: { ...game.draftState!, picks } }
  return picks.length === game.players.length * 3 ? finishMilty(next, catalogue, chance) : next
}

function finishMilty(game: Game, catalogue: Catalogue, chance: Chance): Game {
  const seated = game.players.map((p) => {
    const faction = pickOf(game, p.id, 'faction')
    const factionId = faction?.kind === 'faction' ? faction.factionId : null
    const result: Result = { factionId, colourId: null, rankReceived: null, drawPosition: null, priorityPosition: null, byOrganiser: !!faction?.byOrganiser }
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
  const last = game.draftState?.picks.at(-1)
  if (game.setup !== 'milty' || !last || (game.stage !== 'picking' && game.stage !== 'ready')) return new GameError('conflict', 'There is no pick to take back.')
  if (inPlay(game)) return playLocked()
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
  return { ...reopened, draftState: { ...state, picks: state.picks.slice(0, -1) } }
}
