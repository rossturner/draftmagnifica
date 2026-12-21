import type { Actor } from '../draft/game.ts'
import { checkPlayOptions } from '../draft/limits.ts'
import { closeBuild, turnOf } from '../draft/map.ts'
import { type Game, GameError } from '../draft/model.ts'
import { lawById, lawsFor, objectivesFor, secretById, sourceById, sourcesFor, strategyCardsFor } from './cards.ts'
import type { PlayRecord, RecordPlayer } from './model.ts'
import { cardsEach, custodiansTaken, nextChooser, playState, zeroHolder } from './state.ts'

export interface Stamp { requestId: string; at: string }
export interface StartInput { speakerPlayerId: string | null; victoryPoints: number; cardsEach: number }
export type Action =
  | { kind: 'choose'; card: string; chooser: string; receiver?: string | undefined }
  | { kind: 'giveBack'; card: string }
  | { kind: 'endTurn' | 'pass' | 'act' | 'speaker' | 'zero'; playerId: string }
  | { kind: 'next' | 'previous'; counter: number }
  | { kind: 'reveal' | 'unreveal'; objective: string }
  | { kind: 'change'; from: string; to: string }
  | { kind: 'score' | 'unscore'; objective: string; playerId: string }
  | { kind: 'secret'; playerId: string; points: 1 | -1; again?: boolean | undefined }
  | { kind: 'law'; law: string; playerId?: string | undefined; secret?: string | undefined; scorer?: string | undefined }
  | { kind: 'discard' | 'removeLaw'; law: string }
  | { kind: 'moveLaw'; law: string; playerId: string }
  | { kind: 'points'; source: string; players: { playerId: string; points: number }[]; from?: string | undefined; description?: string | undefined; again?: boolean | undefined }
  | { kind: 'move'; position: number; from: string; playerId: string }
  | { kind: 'remove'; position: number; playerId: string }
  | { kind: 'finish'; winner: string; counter: number }

const REPEAT_MS = 2 * 60 * 1000
const stale = () => new GameError('conflict', 'Someone else has just recorded something. Check the game and try again.')
const invalid = (message: string, field?: string) => new GameError('invalid', message, field)
const one = (playerId: string, points = 0, role: RecordPlayer['role'] = 'player'): RecordPlayer => ({ playerId, role, points })

function append(game: Game, actor: Actor, stamp: Stamp, kind: string, fields: Partial<PlayRecord>): Game {
  const me = game.players.find((p) => p.id === actor.playerId)
  const record: PlayRecord = { position: game.records.length, kind, card: null, fromCard: null, description: null, refersTo: null, requestId: stamp.requestId, recordedBy: me?.id ?? null, recordedByName: me?.name ?? null, recordedAt: stamp.at, players: [], ...fields }
  return { ...game, records: [...game.records, record], playCounter: game.playCounter + 1 }
}

function allowed(actor: Actor): void {
  if (!actor.organiser && !actor.playerId) throw new GameError('forbidden', 'Open your personal link to record the game.')
}

function player(game: Game, id: string, field = 'playerId'): string {
  if (!game.players.some((p) => p.id === id)) throw invalid('That player is no longer in the game.', field)
  return id
}

export function startPlay(game: Game, actor: Actor, input: StartInput, stamp: Stamp): Game {
  allowed(actor)
  if (game.records[0]?.requestId === stamp.requestId) return game
  if (game.records.length > 0) throw new GameError('conflict', 'The game has already started.')
  if (game.stage !== 'ready') throw new GameError('conflict', 'Every player needs a faction before the game can start.')
  checkPlayOptions(input)
  const speaker = input.speakerPlayerId ?? game.speakerPlayerId
  if (!speaker) throw invalid('Choose who starts as speaker.', 'speakerPlayerId')
  player(game, speaker, 'speakerPlayerId')
  let next: Game = { ...game, victoryPoints: input.victoryPoints, cardsEach: input.cardsEach }
  if (turnOf(game)) {
    if (!actor.organiser) throw new GameError('forbidden', 'Players are still placing systems. Only the organiser can start the game now.')
    next = closeBuild(next)
  }
  return append(next, actor, stamp, 'start', { players: [one(speaker)] })
}

export function undoRecord(game: Game, actor: Actor, counter: number): Game {
  allowed(actor)
  if (counter !== game.playCounter) throw stale()
  if (game.records.length === 0) throw new GameError('conflict', 'There is nothing to undo.')
  return { ...game, records: game.records.slice(0, -1), playCounter: game.playCounter + 1 }
}

function repeated(game: Game, kind: string, card: string | null, playerIds: readonly string[], at: string): boolean {
  return game.records.some((r) => r.kind === kind && r.card === card && Math.abs(Date.parse(at) - Date.parse(r.recordedAt)) < REPEAT_MS && r.players.some((p) => p.role === 'player' && p.points > 0 && playerIds.includes(p.playerId)))
}

export function recordAction(game: Game, actor: Actor, action: Action, stamp: Stamp): Game {
  allowed(actor)
  if (game.records.some((r) => r.requestId === stamp.requestId)) return game
  const state = playState(game)
  if (!state) throw new GameError('conflict', 'The game has not started.')
  if (state.winner) throw new GameError('conflict', 'The game is finished. Undo the finish to record more.')
  const add = (kind: string, fields: Partial<PlayRecord> = {}) => append(game, actor, stamp, kind, fields)
  const revealed = (id: string) => state.objectives.some((o) => o.id === id)
  const inPlayLaw = (id: string) => state.laws.find((l) => l.id === id)
  switch (action.kind) {
    case 'choose': {
      if (state.phase !== 'strategy') throw stale()
      if (!strategyCardsFor(game.players.length).includes(action.card)) throw invalid('That strategy card is not in this game.')
      if (state.holdings.some((h) => h.card === action.card)) throw stale()
      player(game, action.chooser, 'chooser')
      const chose = (id: string) => state.holdings.filter((h) => h.chooser === id).length
      if (chose(action.chooser) >= cardsEach(game) || chose(action.chooser) > Math.min(...game.players.map((p) => chose(p.id)))) throw stale()
      const balanced = !!inPlayLaw('checks-and-balances')
      if (balanced && !action.receiver) throw invalid('Choose who received the card.', 'receiver')
      const receiver = action.receiver && action.receiver !== action.chooser ? player(game, action.receiver, 'receiver') : null
      if (receiver && state.holdings.filter((h) => h.holder === receiver).length >= cardsEach(game)) throw invalid('That player already has their strategy cards.', 'receiver')
      return add('choose', { card: action.card, players: [one(action.chooser), ...(receiver ? [one(receiver, 0, 'other')] : [])] })
    }
    case 'giveBack':
      return state.holdings.some((h) => h.card === action.card) ? add('giveBack', { card: action.card }) : game
    case 'endTurn':
    case 'pass':
      if (state.phase !== 'action' || state.acting !== action.playerId) throw stale()
      return add(action.kind, { players: [one(action.playerId)] })
    case 'act':
      if (state.phase !== 'action') throw stale()
      if (!state.holdings.some((h) => h.holder === action.playerId)) throw invalid('That player has no strategy card.')
      return state.acting === action.playerId && !state.passed.includes(action.playerId) ? game : add('act', { players: [one(action.playerId)] })
    case 'speaker':
      player(game, action.playerId)
      return state.speaker === action.playerId ? game : add('speaker', { players: [one(action.playerId)] })
    case 'zero':
      player(game, action.playerId)
      return zeroHolder(game, state) === action.playerId ? game : add('zero', { players: [one(action.playerId)] })
    case 'next':
      if (action.counter !== game.playCounter) throw stale()
      if (state.phase === 'strategy' && nextChooser(game, state)) throw invalid('Every player needs a strategy card first.')
      return add('next')
    case 'previous':
      if (action.counter !== game.playCounter) throw stale()
      if (state.ended.length === 0) throw invalid('This is the first phase of the game.')
      return add('previous')
    case 'reveal':
      if (!objectivesFor(game.expansionIds).some((o) => o.id === action.objective)) throw invalid('That objective is not in this game.')
      return revealed(action.objective) ? game : add('reveal', { card: action.objective })
    case 'change':
      if (!revealed(action.from)) throw stale()
      if (state.objectives.find((o) => o.id === action.from)?.secret) throw invalid('This objective was revealed by Classified Document Leaks. Remove Classified Document Leaks to change it.')
      if (!objectivesFor(game.expansionIds).some((o) => o.id === action.to) || revealed(action.to)) throw invalid('Choose an objective that has not been revealed.')
      return add('change', { card: action.to, fromCard: action.from })
    case 'unreveal':
      if (state.objectives.find((o) => o.id === action.objective)?.secret) throw invalid('This objective was revealed by Classified Document Leaks. Remove Classified Document Leaks to remove it.')
      return revealed(action.objective) ? add('unreveal', { card: action.objective }) : game
    case 'score':
    case 'unscore': {
      const objective = state.objectives.find((o) => o.id === action.objective)
      if (!objective) throw stale()
      player(game, action.playerId)
      return objective.scoredBy.includes(action.playerId) === (action.kind === 'score') ? game : add(action.kind, { card: action.objective, players: [one(action.playerId)] })
    }
    case 'secret':
      player(game, action.playerId)
      if (action.points < 0 && (state.secrets[action.playerId] ?? 0) <= 0) throw invalid('That player has no secret objective recorded.')
      if (action.points > 0 && !action.again && repeated(game, 'secret', null, [action.playerId], stamp.at)) throw new GameError('conflict', 'This player scored a secret objective a moment ago.', 'again')
      return add('secret', { players: [one(action.playerId, action.points)] })
    case 'law': {
      const law = lawById.get(action.law)
      if (!law || !lawsFor(game.expansionIds).includes(law)) throw invalid('That law is not in this game.')
      if (inPlayLaw(action.law)) return game
      if (law.elects && !action.playerId) throw invalid('Choose the player.', 'playerId')
      const holder = law.elects ? player(game, action.playerId!) : null
      if (law.id !== 'classified-document-leaks') return add('law', { card: law.id, players: holder ? [one(holder)] : [] })
      if (!action.secret || !secretById.has(action.secret)) throw invalid('Choose the secret objective.', 'secret')
      const scorer = player(game, action.scorer ?? '', 'scorer')
      if ((state.secrets[scorer] ?? 0) < 1) throw invalid('That player has no secret objective recorded.', 'scorer')
      return add('law', { card: law.id, fromCard: action.secret, players: [one(scorer, 0, 'other')] })
    }
    case 'discard':
      return inPlayLaw(action.law) ? add('discard', { card: action.law }) : game
    case 'removeLaw':
      return inPlayLaw(action.law) ? add('removeLaw', { card: action.law }) : game
    case 'moveLaw': {
      const law = inPlayLaw(action.law)
      if (!law) throw stale()
      if (!lawById.get(action.law)?.elects) throw invalid('That law is not held by a player.')
      player(game, action.playerId)
      return law.holder === action.playerId ? game : add('moveLaw', { card: action.law, players: [one(action.playerId)] })
    }
    case 'points': {
      const source = sourceById.get(action.source)
      if (!source || !sourcesFor(game.expansionIds).includes(source)) throw invalid('That source of points is not in this game.')
      if (action.players.length === 0 || (!source.many && action.players.length > 1)) throw invalid('Choose the player.', 'players')
      if (new Set(action.players.map((p) => p.playerId)).size !== action.players.length) throw invalid('Name each player once.', 'players')
      for (const p of action.players) {
        player(game, p.playerId, 'players')
        const allowedAmount = source.anyAmount ? Number.isInteger(p.points) && p.points !== 0 && Math.abs(p.points) <= 20 : p.points === 1 || (source.lose === true && p.points === -1)
        if (!allowedAmount) throw invalid('Enter the number of points.', 'players')
      }
      if (source.described && !action.description?.trim()) throw invalid('Describe where the points came from.', 'description')
      const from = source.from ? player(game, action.from ?? '', 'from') : null
      if (from && action.players.some((p) => p.playerId === from)) throw invalid('A player cannot hold their own Support for the Throne.', 'from')
      if (source.once === 'game' && custodiansTaken(state)) throw new GameError('conflict', 'The custodians token has already been recorded.')
      if (source.once === 'round' && state.points.some((p) => p.source === source.id && p.round === state.round)) throw new GameError('conflict', 'The point from Imperial has already been recorded this round.')
      if (!source.once && !action.again && repeated(game, 'points', source.id, action.players.map((p) => p.playerId), stamp.at)) throw new GameError('conflict', 'This player gained a point from this a moment ago.', 'again')
      return add('points', { card: source.id, description: source.described ? action.description!.trim() : null, players: [...action.players.map((p) => one(p.playerId, p.points)), ...(from ? [one(from, 0, 'other')] : [])] })
    }
    case 'move': {
      const point = state.points.find((p) => p.position === action.position && p.playerId === action.from)
      if (!point) throw stale()
      if (point.source === 'law' || !sourceById.get(point.source)?.moves) throw invalid('These points cannot move to another player.')
      player(game, action.playerId)
      return action.playerId === action.from ? game : add('move', { refersTo: action.position, players: [one(action.playerId), one(action.from, 0, 'other')] })
    }
    case 'remove':
      return state.points.some((p) => p.position === action.position && p.playerId === action.playerId) ? add('remove', { refersTo: action.position, players: [one(action.playerId)] }) : game
    case 'finish':
      if (action.counter !== game.playCounter) throw stale()
      return add('finish', { players: [one(player(game, action.winner, 'winner'))] })
  }
}
