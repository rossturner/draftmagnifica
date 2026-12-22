import type { Game } from '../../worker/draft/model.ts'
import { type Action, recordAction, startPlay } from '../../worker/play/actions.ts'
import { nextChooser, playState } from '../../worker/play/state.ts'
import { newGame, organiser } from '../draft/support.ts'

const factions = ['naalu-collective', 'federation-of-sol', 'xxcha-kingdom', 'emirates-of-hacan', 'titans-of-ul', 'argent-flight']
export const readyToPlay = (count = 6, expansionIds = ['pok']): Game => {
  const game = newGame(count, { method: 'assigned', expansionIds })
  const result = (i: number) => ({ factionId: factions[i] ?? `base-${i + 1}`, colourId: `c${i}`, kingId: null, homeId: null, rankReceived: null, drawPosition: null, priorityPosition: null, byOrganiser: true })
  return { ...game, stage: 'ready', speakerPlayerId: game.players[2]!.id, players: game.players.map((p, i) => ({ ...p, result: result(i) })) }
}
let count = 0
export const stamp = (at = '2027-01-16T12:00:00.000Z') => ({ requestId: `r${++count}`, at })
export const started = (players = 6, expansionIds = ['pok']) => startPlay(readyToPlay(players, expansionIds), organiser, { speakerPlayerId: null, victoryPoints: 10 }, stamp())
export const act = (game: Game, action: Action, at?: string) => recordAction(game, organiser, action, stamp(at))
export const state = (game: Game) => playState(game)!
export const seat = (game: Game, n: number) => game.players.find((p) => p.seat === n)!.id
const order = ['leadership', 'diplomacy', 'politics', 'construction', 'trade', 'warfare', 'technology', 'imperial']
export function chooseAll(game: Game) {
  let i = 0
  for (let chooser = nextChooser(game, state(game)); chooser; chooser = nextChooser(game, state(game))) game = act(game, { kind: 'choose', card: order[i++]!, chooser })
  return game
}
export const next = (game: Game) => act(game, { kind: 'next', counter: game.playCounter })
