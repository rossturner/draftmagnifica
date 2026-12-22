import type { Actor } from '../draft/game.ts'
import { type Assigned, type Chance, type Dealing, type Game, GameError, type Player, type Result, type Settings, shuffle, type Twilight, type TwilightSettings } from '../draft/model.ts'
import { inPlay, playLocked } from '../play/locked.ts'
import { everyPickMade, pickOf } from '../milty/picks.ts'
import { KELERES, kingById, MAX_PACKS, referenceById, referenceDeck } from './cards.ts'
import { passing, type Passed, type Table, withForced } from './passing.ts'

const CARDS_EACH = 3
export const isTwilight = (game: Pick<Settings, 'mode'>) => game.mode === 'twilight'
const conflict = (message: string) => new GameError('conflict', message)
const invalid = (message: string, field?: string) => new GameError('invalid', message, field)

export const maxPacks = (expansionIds: readonly string[]) => Math.min(MAX_PACKS, Math.floor(referenceDeck(expansionIds).length / CARDS_EACH))

export function raisedPacks(settings: Pick<Settings, 'twilight' | 'expansionIds'>, count: number): TwilightSettings | null {
  const { twilight } = settings
  return twilight && twilight.packCount != null && twilight.packCount < count ? { ...twilight, packCount: Math.min(count, maxPacks(settings.expansionIds)) } : twilight
}

export function checkTwilight(settings: Settings, playerCount: number): void {
  if (!isTwilight(settings)) return
  const { twilight, expansionIds, setup, milty } = settings
  if (!twilight) throw invalid('Choose how the faction reference cards are dealt.')
  if (!expansionIds.includes('te')) throw invalid('Twilight’s Fall needs Thunder’s Edge.')
  if (playerCount > 8) throw invalid('Twilight’s Fall is for 3 to 8 players.', 'players')
  if (setup !== 'milty') return
  if (milty?.bans) throw invalid('There are no bans in Twilight’s Fall.')
  const packs = twilight.packCount ?? playerCount
  const most = maxPacks(expansionIds)
  if (packs < playerCount || packs > most) throw invalid(`There can be ${playerCount} to ${most} packs.`, 'packCount')
}

export function dealReference(expansionIds: readonly string[], count: number, dealing: Dealing, chance: Chance): string[][] {
  const deck = referenceDeck(expansionIds).map((c) => c.factionId)
  if (dealing === 'random') {
    const drawn = shuffle(deck, chance)
    return Array.from({ length: count }, (_, i) => drawn.slice(i * CARDS_EACH, (i + 1) * CARDS_EACH))
  }
  const third = Math.floor(deck.length / CARDS_EACH)
  const thirds = [deck.slice(0, third), deck.slice(third, deck.length - third), deck.slice(deck.length - third)].map((part) => shuffle(part, chance))
  return Array.from({ length: count }, (_, i) => shuffle(thirds.map((part) => part[i]!), chance))
}

const noTwilight: Twilight = { order: [], hands: [], keeps: [], assignments: {}, rankings: {}, objectives: [], splice: null, starting: {} }

export const packState = (expansionIds: readonly string[], count: number, dealing: Dealing, chance: Chance): Twilight => ({ ...noTwilight, hands: dealReference(expansionIds, count, dealing, chance) })

export const referenceTable = (game: Game): Table => ({ players: game.twilightState!.order, step: 1, hands: game.twilightState!.hands, mayKeep: (kept) => kept.length < CARDS_EACH })

export function startTwilight(game: Game, chance: Chance): Game {
  checkTwilight(game, game.players.length)
  const dealt: Game = { ...game, stage: 'picking', speakerPlayerId: null, twilightState: { ...noTwilight, order: shuffle(game.players, chance).map((p) => p.id), hands: dealReference(game.expansionIds, game.players.length, game.twilight!.dealing, chance) } }
  return { ...dealt, twilightState: { ...dealt.twilightState!, keeps: withForced(referenceTable(dealt), []) } }
}

export function own(game: Game, actor: Actor): string {
  if (inPlay(game)) throw playLocked()
  if (!isTwilight(game) || !game.twilightState) throw conflict('This game does not use Twilight’s Fall.')
  if (!actor.playerId) throw new GameError('forbidden', 'These cards are hidden. To choose for a player, open their link in a private window.')
  return actor.playerId
}

export function keptBy(game: Game, playerId: string): readonly string[] {
  if (game.setup === 'milty') {
    const pack = pickOf(game, playerId, 'pack')
    return pack?.kind === 'pack' ? game.twilightState!.hands[pack.pack]! : []
  }
  return passing(referenceTable(game), game.twilightState!.keeps).keptBy(playerId)
}

const chosenAll = (game: Game, now: Passed | null) => game.setup === 'milty' ? everyPickMade(game) : (now ?? passing(referenceTable(game), game.twilightState!.keeps)).finished
export const assigning = (game: Game, now: Passed | null = null) => isTwilight(game) && game.stage === 'picking' && !!game.twilightState && chosenAll(game, now)

export function keepFrom(table: Table, keeps: Twilight['keeps'], playerId: string, { card, held }: { card: string; held: number }): Twilight['keeps'] {
  const now = passing(table, keeps)
  const hand = now.handOf(playerId)
  if (held !== now.keptBy(playerId).length || !hand?.includes(card)) throw conflict('Your cards have changed since you opened this page. Check them and choose again.')
  if (!table.mayKeep(now.keptBy(playerId), card)) throw invalid('You already have as many cards of this kind as you can keep.')
  return withForced(table, [...keeps, { playerId, card, madeBy: 'player' }])
}

export function keepReference(game: Game, actor: Actor, choice: { card: string; held: number }): Game {
  const playerId = own(game, actor)
  if (game.setup === 'milty') throw conflict('Choose a pack, not single cards.')
  if (game.stage !== 'picking') throw conflict('The game has moved on to another stage.')
  const state = game.twilightState!
  return { ...game, twilightState: { ...state, keeps: keepFrom(referenceTable(game), state.keeps, playerId, choice) } }
}

export function assignCards(game: Game, actor: Actor, cards: Assigned, kingIds: string[], chance: Chance): Game {
  const playerId = own(game, actor)
  if (!assigning(game)) throw conflict('The game has moved on to another stage.')
  const { priority, home, units } = cards
  const kept = keptBy(game, playerId)
  if (new Set([priority, home, units]).size !== CARDS_EACH || ![priority, home, units].every((id) => kept.includes(id))) throw invalid('Use each of your three cards once.')
  const wanted = game.setup === 'milty' ? 0 : game.players.length
  if (wanted === 0 && kingIds.length > 0) throw invalid('Kings are picked in the draft, so there is nothing to rank.', 'kingIds')
  if (kingIds.length < wanted) throw invalid(`Rank at least ${wanted} Kings.`, 'kingIds')
  if (new Set(kingIds).size !== kingIds.length || !kingIds.every((id) => kingById.has(id))) throw invalid('Rank each King only once.', 'kingIds')
  const state = game.twilightState!
  const next: Game = { ...game, twilightState: { ...state, assignments: { ...state.assignments, [playerId]: { priority, home, units } }, rankings: wanted ? { ...state.rankings, [playerId]: kingIds } : state.rankings } }
  return next.players.every((p) => next.twilightState!.assignments[p.id]) ? reveal(next, chance) : next
}

function kingsFor(game: Game, seated: readonly Player[]): Map<string, string> {
  if (game.setup === 'milty') return new Map(game.players.map((p) => { const king = pickOf(game, p.id, 'king'); if (king?.kind !== 'king') throw new Error('Every King is picked before the cards are revealed.'); return [p.id, king.kingId] }))
  const taken = new Map<string, string>()
  for (const { id } of [...seated].reverse()) {
    const free = game.twilightState!.rankings[id]!.find((king) => ![...taken.values()].includes(king))!
    taken.set(id, free)
  }
  return taken
}

function reveal(game: Game, chance: Chance): Game {
  const { assignments } = game.twilightState!
  const number = (id: string) => referenceById.get(assignments[id]!.priority)!.priority
  const seated = [...game.players].sort((a, b) => number(a.id) - number(b.id))
  const chosen = kingsFor(game, seated)
  const held = new Set(game.players.flatMap((p) => [...keptBy(game, p.id)]))
  const unused = shuffle(referenceDeck(game.expansionIds).map((c) => c.factionId).filter((id) => id !== KELERES && !held.has(id)), chance)
  const players = game.players.map((p) => {
    const kingId = chosen.get(p.id)!
    const { home } = assignments[p.id]!
    const result: Result = { factionId: null, colourId: kingById.get(kingId)!.colour, kingId, homeId: home === KELERES ? unused[0]! : home, rankReceived: null, drawPosition: null, priorityPosition: null, byOrganiser: false }
    return { ...p, seat: seated.indexOf(p) + 1, result }
  })
  return { ...game, players, speakerPlayerId: seated[0]!.id, stage: 'ready' }
}
