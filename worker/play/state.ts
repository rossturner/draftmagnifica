import type { Game } from '../draft/model.ts'
import { inPlay } from './locked.ts'
import { afterStatus, lawById, objectiveById, strategyCardsFor } from './cards.ts'
import { heldByOne, replacedBy } from '../twilight/cards.ts'
import { startingDone } from '../twilight/splice.ts'
import type { Phase, PlayRecord, PlayState, Point, Snapshot, TurnEntry } from './model.ts'

export const cardsEach = (playerCount: number) => (playerCount <= 4 ? 2 : 1)

export function fromSpeaker(game: Game, speaker: string | null): string[] {
  const seats = [...game.players].sort((a, b) => a.seat - b.seat).map((p) => p.id)
  const at = Math.max(0, seats.indexOf(speaker ?? ''))
  return [...seats.slice(at), ...seats.slice(0, at)]
}

export function nextChooser(game: Game, state: PlayState): string | null {
  const chose = (id: string) => state.holdings.filter((h) => h.chooser === id).length
  for (let loop = 1; loop <= cardsEach(game.players.length); loop++) for (const id of fromSpeaker(game, state.speaker)) if (chose(id) < loop) return id
  return null
}

export const telepathicHolder = (game: Game, state: PlayState) => game.players.find((p) => state.held[p.id]?.includes('telepathic'))?.id ?? null
export const zeroHolder = (game: Game, state: PlayState) => state.zero ?? telepathicHolder(game, state) ?? game.players.find((p) => p.result?.factionId === 'naalu-collective')?.id ?? null

export function turnOrder(game: Game, state: PlayState): TurnEntry[] {
  const cards = strategyCardsFor(game.players.length, game.mode)
  const zero = zeroHolder(game, state)
  return game.players
    .flatMap((p) => {
      const held = state.holdings.filter((h) => h.holder === p.id).map((h) => h.card)
      if (held.length === 0) return []
      return [{ playerId: p.id, number: p.id === zero ? 0 : Math.min(...held.map((card) => cards.indexOf(card) + 1)), cards: held }]
    })
    .sort((a, b) => a.number - b.number)
}

export function votingOrder(game: Game, state: PlayState): string[] {
  const seats = fromSpeaker(game, state.speaker)
  const order = [...seats.slice(1), seats[0]!]
  const argent = game.players.find((p) => p.result?.factionId === 'argent-flight')?.id
  return argent ? [argent, ...order.filter((id) => id !== argent)] : order
}

export const custodiansTaken = (state: PlayState) => state.points.some((p) => p.source === 'custodians')

export function totals(game: Game, state: PlayState): Record<string, number> {
  return Object.fromEntries(game.players.map((p) => [p.id,
    state.objectives.filter((o) => o.scoredBy.includes(p.id)).reduce((sum, o) => sum + o.worth, 0) +
    (state.secrets[p.id] ?? 0) +
    state.points.filter((point) => point.playerId === p.id).reduce((sum, point) => sum + point.points, 0)]))
}

const without = (goods: Record<string, number>, card: string) => Object.fromEntries(Object.entries(goods).filter(([key]) => key !== card))
const who = (record: PlayRecord, role: 'player' | 'other' = 'player') => record.players.find((p) => p.role === role)?.playerId ?? null
const worthOf = (id: string) => objectiveById.get(id)?.stage ?? 1
const snapshot = ({ phase, round, holdings, goods, taken, passed, acting, zero }: PlayState): Snapshot => ({ phase, round, holdings, goods, taken, passed, acting, zero })

function after(game: Game, state: PlayState, from: string, passed: readonly string[]): string | null {
  const order = turnOrder(game, state).map((t) => t.playerId)
  const at = order.indexOf(from)
  for (let step = 1; step <= order.length; step++) {
    const id = order[(at + step) % order.length]!
    if (!passed.includes(id)) return id
  }
  return null
}

function forward(game: Game, state: PlayState): PlayState {
  const ended = [...state.ended, snapshot(state)]
  if (state.phase === 'strategy') {
    const held = new Set(state.holdings.map((h) => h.card))
    const goods = { ...state.goods }
    for (const card of strategyCardsFor(game.players.length, game.mode)) if (!held.has(card)) goods[card] = (goods[card] ?? 0) + 1
    const moved = { ...state, phase: 'action' as Phase, goods, passed: [], ended }
    return { ...moved, acting: turnOrder(game, moved)[0]?.playerId ?? null }
  }
  if (state.phase === 'action') return { ...state, phase: 'status', acting: null, ended }
  const cleared = { ...state, holdings: [], passed: [], acting: null, zero: null, ended }
  const following = state.phase === 'status' ? afterStatus(game.mode, { tyrant: state.tyrant, custodiansTaken: custodiansTaken(state) }) : 'round'
  if (following !== 'round') return { ...cleared, phase: following }
  return { ...cleared, phase: 'strategy', round: state.round + 1 }
}

function back(state: PlayState): PlayState {
  const last = state.ended.at(-1)
  return last ? { ...state, ...last, ended: state.ended.slice(0, -1) } : state
}

function passLaw(state: PlayState, record: PlayRecord): PlayState {
  const holder = who(record)
  let next: PlayState = { ...state, laws: [...state.laws, { id: record.card!, holder, position: record.position }] }
  if (lawById.get(record.card!)?.point && holder) {
    const point: Point = { position: record.position, round: state.round, playerId: holder, points: 1, source: 'law', card: record.card, from: null, description: null }
    next = { ...next, points: [...next.points, point] }
  }
  const scorer = who(record, 'other')
  if (record.card === 'classified-document-leaks' && record.fromCard && scorer) {
    next = { ...next, objectives: [...next.objectives, { id: record.fromCard, worth: 1, scoredBy: [scorer], secret: true }], secrets: { ...next.secrets, [scorer]: (next.secrets[scorer] ?? 0) - 1 } }
  }
  return next
}

function removeLaw(game: Game, state: PlayState, record: PlayRecord): PlayState {
  const passed = game.records[state.laws.find((l) => l.id === record.card)?.position ?? -1]
  const next = { ...state, laws: state.laws.filter((l) => l.id !== record.card), points: state.points.filter((p) => !(p.source === 'law' && p.card === record.card)) }
  const scorer = passed ? who(passed, 'other') : null
  if (record.card !== 'classified-document-leaks' || !passed?.fromCard || !scorer) return next
  return { ...next, objectives: next.objectives.filter((o) => o.id !== passed.fromCard), secrets: { ...next.secrets, [scorer]: (next.secrets[scorer] ?? 0) + 1 } }
}

function addPoints(state: PlayState, record: PlayRecord): PlayState {
  const from = who(record, 'other')
  const kept = record.card === 'support' ? state.points.filter((p) => !(p.source === 'support' && p.from === from)) : state.points
  const added = record.players.filter((p) => p.role === 'player').map((p): Point => ({ position: record.position, round: state.round, playerId: p.playerId, points: p.points, source: record.card!, card: null, from, description: record.description }))
  return { ...state, points: [...kept, ...added] }
}

function mark(state: PlayState, id: string, playerId: string, scored: boolean): PlayState {
  return { ...state, objectives: state.objectives.map((o) => (o.id !== id ? o : { ...o, scoredBy: scored ? [...o.scoredBy, playerId] : o.scoredBy.filter((p) => p !== playerId) })) }
}

export const holderOf = (state: Pick<PlayState, 'held'>, card: string, except: string): string | null =>
  heldByOne(card) ? (Object.entries(state.held).find(([id, cards]) => id !== except && cards.includes(card))?.[0] ?? null) : null

function gain(state: PlayState, playerId: string, card: string): PlayState {
  const held = Object.fromEntries(Object.entries(state.held).map(([id, cards]) => {
    if (id !== playerId) return [id, heldByOne(card) ? cards.filter((c) => c !== card) : cards]
    const old = replacedBy(cards, card)
    return [id, [...cards.filter((c) => c !== old), card]]
  }))
  return { ...state, held }
}

function apply(game: Game, state: PlayState, record: PlayRecord): PlayState {
  const player = who(record)
  switch (record.kind) {
    case 'start': return { ...state, speaker: player ?? state.speaker }
    case 'choose': return { ...state, holdings: [...state.holdings, { card: record.card!, chooser: player!, holder: who(record, 'other') ?? player! }], goods: without(state.goods, record.card!), taken: { ...state.taken, [record.card!]: state.goods[record.card!] ?? 0 } }
    case 'giveBack': return { ...state, holdings: state.holdings.filter((h) => h.card !== record.card), goods: state.taken[record.card!] ? { ...state.goods, [record.card!]: state.taken[record.card!]! } : state.goods, taken: without(state.taken, record.card!) }
    case 'act': return { ...state, acting: player, passed: state.passed.filter((p) => p !== player) }
    case 'endTurn': return { ...state, acting: after(game, state, player!, state.passed) }
    case 'pass': {
      const passed = [...state.passed, player!]
      return { ...state, passed, acting: after(game, state, player!, passed) }
    }
    case 'next': return forward(game, state)
    case 'previous': return back(state)
    case 'speaker': return { ...state, speaker: player }
    case 'zero': return { ...state, zero: player }
    case 'reveal': return { ...state, objectives: [...state.objectives, { id: record.card!, worth: worthOf(record.card!), scoredBy: [], secret: false }] }
    case 'change': return { ...state, objectives: state.objectives.map((o) => (o.id === record.fromCard ? { ...o, id: record.card!, worth: worthOf(record.card!) } : o)) }
    case 'unreveal': return { ...state, objectives: state.objectives.filter((o) => o.id !== record.card) }
    case 'score': return mark(state, record.card!, player!, true)
    case 'unscore': return mark(state, record.card!, player!, false)
    case 'secret': return { ...state, secrets: { ...state.secrets, [player!]: (state.secrets[player!] ?? 0) + record.players[0]!.points } }
    case 'law': return passLaw(state, record)
    case 'discard': return { ...state, laws: state.laws.filter((l) => l.id !== record.card), points: lawById.get(record.card!)?.lostOnDiscard ? state.points.filter((p) => !(p.source === 'law' && p.card === record.card)) : state.points }
    case 'removeLaw': return removeLaw(game, state, record)
    case 'moveLaw': return { ...state, laws: state.laws.map((l) => (l.id === record.card ? { ...l, holder: player } : l)), points: state.points.map((p) => (p.source === 'law' && p.card === record.card ? { ...p, playerId: player! } : p)) }
    case 'points': return addPoints(state, record)
    case 'move': return { ...state, points: state.points.map((p) => (p.position === record.refersTo && p.playerId === who(record, 'other') ? { ...p, playerId: player! } : p)) }
    case 'remove': return { ...state, points: state.points.filter((p) => !(p.position === record.refersTo && p.playerId === player)) }
    case 'tyrant': return { ...state, tyrant: player }
    case 'edict':
    case 'extraEdict': return { ...state, edicts: [...state.edicts.filter((e) => e.position !== record.refersTo), { id: record.card!, round: state.round, position: record.position, playerId: player, at: state.ended.length, extra: record.kind === 'extraEdict' }] }
    case 'removeEdict': return { ...state, edicts: state.edicts.filter((e) => e.position !== record.refersTo) }
    case 'gainCard': return gain(state, player!, record.card!)
    case 'loseCard': return { ...state, held: { ...state.held, [player!]: (state.held[player!] ?? []).filter((c) => c !== record.card) } }
    case 'finish': return { ...state, winner: player }
    default: return state
  }
}

const drawn = (game: Game) => (game.twilightState?.objectives ?? []).map((id) => ({ id, worth: 1, scoredBy: [], secret: false }))
const startingCards = (game: Game): Record<string, string[]> => (game.mode === 'twilight' ? Object.fromEntries(game.players.map((p) => [p.id, startingDone(game) ? game.twilightState!.starting[p.id]! : []])) : {})

export function playStates(game: Game): PlayState[] | null {
  if (!inPlay(game)) return null
  const initial: PlayState = { round: 1, phase: 'strategy', speaker: game.speakerPlayerId, holdings: [], goods: {}, taken: {}, acting: null, passed: [], zero: null, objectives: drawn(game), secrets: {}, laws: [], tyrant: null, edicts: [], held: startingCards(game), points: [], winner: null, ended: [] }
  const states = [initial]
  for (const record of game.records) states.push(apply(game, states.at(-1)!, record))
  return states
}

export const playState = (game: Game): PlayState | null => playStates(game)?.at(-1) ?? null
