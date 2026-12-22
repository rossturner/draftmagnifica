import type { Game } from '../../worker/draft/model.ts'
import { cardById } from '../../worker/twilight/cards.ts'
import { passing } from '../../worker/twilight/passing.ts'
import { keepSplice, spliceTable } from '../../worker/twilight/splice.ts'
import { as } from './support.ts'

export const type = (id: string) => cardById.get(id)!.type
export const now = (game: Game) => passing(spliceTable(game), game.twilightState!.splice!.keeps)

export function spliceAll(game: Game): Game {
  for (let playerId = now(game).choosing[0]; playerId; playerId = now(game).choosing[0]) {
    const kept = now(game).keptBy(playerId)
    const card = now(game).handOf(playerId)!.find((c) => spliceTable(game).mayKeep(kept, c))!
    game = keepSplice(game, as(playerId), { card, held: kept.length })
  }
  return game
}

export const four = (game: Game, id: string) => { const kept = now(game).keptBy(id); return [...kept.filter((c) => type(c) === 'ability').slice(0, 2), kept.find((c) => type(c) === 'upgrade')!, kept.find((c) => type(c) === 'genome')!] }
