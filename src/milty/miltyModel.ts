import { copy } from '../copy.ts'
import { shortName, useFactionName } from '../factions/names.ts'
import type { Game, GamePlayer } from '../game/model.ts'

export type Kind = 'faction' | 'slice' | 'seat'
export const sliceLetter = (index: number) => String.fromCharCode(65 + index)
export const SLICE_AT = [[-1, 0], [0, -1], [1, -1], [-1, -1], [0, -2]] as const

export type MadePick = NonNullable<Game['milty']>['picks'][number]

const valueOf = (pick: MadePick) => (pick.kind === 'faction' ? pick.factionId : pick.kind === 'slice' ? pick.slice : pick.seat)

export function takenBy(game: Game, kind: Kind, value: string | number): GamePlayer | undefined {
  const pick = game.milty?.picks.find((p) => p.kind === kind && valueOf(p) === value)
  return pick && game.players.find((p) => p.id === pick.playerId)
}

export function needs(game: Game, playerId: string): Kind[] {
  const had = new Set(game.milty?.picks.filter((p) => p.playerId === playerId).map((p) => p.kind))
  return (['faction', 'slice', 'seat'] as const).filter((k) => !had.has(k))
}

export function snake(game: Game): string[] {
  const order = game.milty?.order ?? []
  return [...order, ...[...order].reverse(), ...order]
}

export type Pick = { kind: 'faction'; factionId: string } | { kind: 'slice'; slice: number } | { kind: 'seat'; seat: number }

export function acting(game: Game) {
  const turn = game.milty?.turn
  if (!turn || (turn.playerId !== game.me?.playerId && !game.isOrganiser)) return null
  return { ...turn, needs: needs(game, turn.playerId), forOther: turn.playerId !== game.me?.playerId }
}

export const pickOf = (game: Game, playerId: string, kind: Kind) => game.milty?.picks.find((p) => p.playerId === playerId && p.kind === kind)

export function factionOf(game: Game, playerId: string): string | null {
  const pick = pickOf(game, playerId, 'faction')
  return pick?.kind === 'faction' ? pick.factionId : null
}

export function sliceOf(game: Game, playerId: string): number | null {
  const pick = pickOf(game, playerId, 'slice')
  return pick?.kind === 'slice' ? pick.slice : null
}

export function usePickLabel() {
  const factionName = useFactionName()
  return (pick: Pick) => (pick.kind === 'faction' ? copy.milty.take.faction(shortName(factionName(pick.factionId))) : pick.kind === 'slice' ? copy.milty.take.slice(sliceLetter(pick.slice)) : copy.milty.take.seat(pick.seat + 1))
}

export function usePickText() {
  const factionName = useFactionName()
  return (pick: Pick) => (pick.kind === 'faction' ? shortName(factionName(pick.factionId)) : pick.kind === 'slice' ? copy.milty.slice(sliceLetter(pick.slice)) : copy.milty.seat(pick.seat + 1))
}
