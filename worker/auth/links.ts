import type { Game, Player } from '../draft/model.ts'
import { hmac, sameText } from './crypto.ts'

type Linked = Pick<Player, 'id' | 'linkVersion'>

const signature = (secret: string, gameId: string, player: Linked) =>
  hmac(secret, `player-link:${gameId}:${player.id}:${player.linkVersion}`)

export async function playerKey(secret: string, game: Game, player: Player): Promise<string> {
  return `${player.id}.${await signature(secret, game.id, player)}`
}

export async function playerFromKey<P extends Linked>(secret: string, game: { id: string; players: P[] }, key: string): Promise<P | null> {
  const [id, given] = key.split('.')
  const player = game.players.find((p) => p.id === id)
  if (!player || !given) return null
  return sameText(given, await signature(secret, game.id, player)) ? player : null
}
