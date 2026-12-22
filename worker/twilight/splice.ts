import type { Actor } from '../draft/game.ts'
import { hasEnded, layoutSpaces } from '../draft/map.ts'
import { type Chance, type Game, GameError, shuffle, type Twilight } from '../draft/model.ts'
import { spaceKey } from '../map/spaces.ts'
import { objectivesFor } from '../play/cards.ts'
import { inPlay, playLocked } from '../play/locked.ts'
import { cardById, cardsIn, type CardType, SPLICE_LIMITS as LIMITS, STARTING_CARDS, STARTING_LIMITS as STARTING, TECHNOLOGIES } from './cards.ts'
import { isTwilight, keepFrom, own } from './draft.ts'
import { passing, type Passed, type Table, withForced } from './passing.ts'

type Spliced = keyof typeof LIMITS
const kinds = Object.keys(LIMITS) as Spliced[]
const typeOf = (id: string): CardType | undefined => cardById.get(id)?.type
const count = (ids: readonly string[], type: CardType | undefined) => ids.filter((id) => typeOf(id) === type).length
const conflict = (message: string) => new GameError('conflict', message)

export function mapReady(game: Game): boolean {
  if (game.setup === 'milty' || game.systemMode === 'table') return true
  if (game.systemMode === 'players') return !!game.build && (game.build.closed || hasEnded(game.build))
  return layoutSpaces(game).every((s) => s.kind !== 'system' || game.map?.map.tiles[spaceKey(s)])
}

export const spliceTable = (game: Game): Table => ({
  players: [...game.players].sort((a, b) => a.seat - b.seat).map((p) => p.id),
  step: -1,
  hands: game.twilightState!.splice!.hands,
  mayKeep: (kept, card) => count(kept, typeOf(card)) < LIMITS[typeOf(card) as Spliced],
})

function dealSplice(game: Game, chance: Chance): Game {
  const state = game.twilightState!
  const decks = kinds.map((type) => shuffle(cardsIn(game.expansionIds).filter((c) => c.type === type).map((c) => c.id), chance))
  const hands = game.players.map((_, i) => kinds.flatMap((type, k) => decks[k]!.slice(i * LIMITS[type], (i + 1) * LIMITS[type])))
  const objectives = state.objectives.length ? state.objectives : shuffle(objectivesFor(game.expansionIds).filter((o) => o.stage === 1).map((o) => o.id), chance).slice(0, 2)
  const dealt: Game = { ...game, twilightState: { ...state, objectives, starting: {}, splice: { hands, keeps: [] } } }
  return { ...dealt, twilightState: { ...dealt.twilightState!, splice: { hands, keeps: withForced(spliceTable(dealt), []) } } }
}

export function settleTwilight(game: Game, chance: Chance): Game {
  if (!isTwilight(game) || game.stage !== 'ready' || inPlay(game) || game.twilightState!.splice || !mapReady(game)) return game
  return dealSplice(game, chance)
}

function beforePlay(game: Game): Twilight {
  if (inPlay(game)) throw playLocked()
  if (!isTwilight(game) || game.stage !== 'ready') throw conflict('The splice has not started.')
  return game.twilightState!
}

export function startSplice(game: Game, chance: Chance): Game {
  if (beforePlay(game).splice) throw conflict('The splice has already started.')
  if (game.systemMode === 'players') throw conflict('Players are still placing systems.')
  return dealSplice(game, chance)
}

export function restartSplice(game: Game, chance: Chance): Game {
  if (!beforePlay(game).splice) throw conflict('The splice has not started.')
  return dealSplice(game, chance)
}

export const splicePassing = (game: Game): Passed | null => (game.twilightState?.splice ? passing(spliceTable(game), game.twilightState.splice.keeps) : null)
export const spliceDone = (game: Game, now: Passed | null = splicePassing(game)) => !!now?.finished
export const startingDone = (game: Game, now: Passed | null = splicePassing(game)) => spliceDone(game, now) && game.players.every((p) => game.twilightState!.starting[p.id])

export function keepSplice(game: Game, actor: Actor, choice: { card: string; held: number }): Game {
  const playerId = own(game, actor)
  const { splice } = game.twilightState!
  if (!splice) throw conflict('The splice has not started.')
  return { ...game, twilightState: { ...game.twilightState!, splice: { ...splice, keeps: keepFrom(spliceTable(game), splice.keeps, playerId, choice) } } }
}

export function chooseStarting(game: Game, actor: Actor, cards: string[]): Game {
  const playerId = own(game, actor)
  if (!spliceDone(game)) throw conflict('The splice has not finished.')
  if (startingDone(game)) throw conflict('Every player has chosen their starting cards.')
  const state = game.twilightState!
  const allowed = [...passing(spliceTable(game), state.splice!.keeps).keptBy(playerId), ...TECHNOLOGIES]
  const fits = cards.length === STARTING_CARDS && new Set(cards).size === STARTING_CARDS && cards.every((id) => allowed.includes(id)) && kinds.every((type) => count(cards, type) <= STARTING[type])
  if (!fits) throw new GameError('invalid', 'Choose two abilities, one unit upgrade and one genome. A faction technology can take the place of any of them.', 'cards')
  return { ...game, twilightState: { ...state, starting: { ...state.starting, [playerId]: cards } } }
}
