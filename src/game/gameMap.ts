import { homesOf } from '../../worker/draft/map.ts'
import { readSaved } from '../../worker/map/link.ts'
import { homesInOrder } from '../../worker/map/moves.ts'
import type { GameMap } from '../../worker/map/spaces.ts'
import { type MapSeat, seatColours, usualColour } from '../map/scene.ts'
import { playerColours } from '../theme.ts'
import { type Game, type GamePlayer, hasPlacementChoice, mapFinished, playerIn } from './model.ts'

const colourIn = (player: GamePlayer | undefined) => playerColours[player?.result?.colourId ?? '']

function seatColoursFor(game: Game, seated: readonly (GamePlayer | undefined)[]): string[] {
  const taken = new Set(game.players.map(colourIn))
  const kept = seated.map((player, i) => colourIn(player) ?? (taken.has(usualColour(i)) ? undefined : usualColour(i)))
  const free = seatColours.filter((colour) => !taken.has(colour) && !kept.includes(colour))
  return kept.map((colour) => colour ?? free.shift()!)
}

export const withPlayersHomes = (game: Game, map: GameMap): GameMap => ({ ...map, homes: homesOf(game, map.spaces) })

const seatedOn = (game: Game, spaces: GameMap['spaces']) => homesInOrder(spaces).map((_, i) => playerIn(game, i))

export function seatsOn(game: Game, { spaces }: GameMap): MapSeat[] {
  const seated = seatedOn(game, spaces)
  const colours = seatColoursFor(game, seated)
  return seated.map((player, i) => ({ name: player?.name ?? null, colour: colours[i]! }))
}

export function gameMap(game: Game) {
  const saved = readSaved(game.map.link)
  if (!saved) return null
  const seated = seatedOn(game, saved.map.spaces)
  const placers = Object.fromEntries((game.build?.placements ?? []).filter((p) => saved.map.tiles[p.key] === p.tile).map((p) => [p.key, seated.findIndex((player) => player?.id === p.playerId)]))
  return { saved, map: withPlayersHomes(game, saved.map), seats: seatsOn(game, saved.map), placers }
}

export function withFixed<T extends { map: { tiles: Record<string, string> } }>(drawn: T | null, game: Game): T | null {
  const fixed = game.milty?.fixed ?? {}
  return drawn && Object.keys(fixed).length ? { ...drawn, map: { ...drawn.map, tiles: { ...drawn.map.tiles, ...fixed } } } : drawn
}

export type MapEditing = 'everything' | 'systems' | 'layout'

export function mapEditing(game: Game): MapEditing | 'closed' {
  if (game.setup === 'milty') return 'closed'
  if (game.systemMode === 'organiser') return 'everything'
  if (mapFinished(game)) return 'systems'
  return hasPlacementChoice(game) ? 'closed' : 'layout'
}

export type DrawnMap = NonNullable<ReturnType<typeof gameMap>>

export function recordOf(game: Game, key: string, tile: string | undefined) {
  const placement = game.build?.placements.find((p) => p.key === key)
  if (!placement) return undefined
  const { automatic, byOrganiser, extra } = placement
  const how = placement.tile !== tile ? 'changed' : automatic ? 'automatic' : byOrganiser ? 'organiser' : extra ? 'extra' : 'placed'
  return { how, placement } as const
}
