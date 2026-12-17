import type { Game, Player } from '../draft/model.ts'
import { hmac, sameText } from './crypto.ts'

const signature = (secret: string, game: Game, player: Player) =>
  hmac(secret, `player-link:${game.id}:${player.id}:${player.linkVersion}`)

export async function playerKey(secret: string, game: Game, player: Player): Promise<string> {
  return `${player.id}.${await signature(secret, game, player)}`
}

export async function playerFromKey(secret: string, game: Game, key: string): Promise<Player | null> {
  const [id, given] = key.split('.')
  const player = game.players.find((p) => p.id === id)
  if (!player || !given) return null
  return sameText(given, await signature(secret, game, player)) ? player : null
}
