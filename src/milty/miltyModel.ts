import { kindsOf } from '../../worker/milty/draft.ts'
import { kingById } from '../../worker/twilight/cards.ts'
import { copy } from '../copy.ts'
import { shortName, useFactionName } from '../factions/names.ts'
import type { MiltyPickInput } from '../../worker/draft/model.ts'
import type { Game, GamePlayer } from '../game/model.ts'

export type Kind = MadePick['kind']
export type MadePick = NonNullable<Game['milty']>['picks'][number]

export const sliceLetter = (index: number) => String.fromCharCode(65 + index)
export const SLICE_AT = [[-1, 0], [0, -1], [1, -1], [-1, -1], [0, -2]] as const

function valueOf(pick: MadePick): string | number {
  if (pick.kind === 'faction') return pick.factionId
  if (pick.kind === 'slice') return pick.slice
  if (pick.kind === 'pack') return pick.pack
  return pick.kind === 'king' ? pick.kingId : pick.seat
}

export function takenBy(game: Game, kind: Kind, value: string | number): GamePlayer | undefined {
  const pick = game.milty?.picks.find((p) => p.kind === kind && valueOf(p) === value)
  return pick && game.players.find((p) => p.id === pick.playerId)
}

export function needs(game: Game, playerId: string): Kind[] {
  const had = new Set(game.milty?.picks.filter((p) => p.playerId === playerId).map((p) => p.kind))
  return kindsOf(game).filter((k) => !had.has(k))
}

export function snake(game: Game): string[] {
  const order = game.milty?.order ?? []
  return [...order, ...[...order].reverse(), ...order]
}

export type Pick = MiltyPickInput

export function canPick(game: Game, pickingFor: number | null): readonly Kind[] {
  const turn = game.milty?.turn
  const allowed = !!turn && (turn.playerId === game.me?.playerId || (game.isOrganiser && turn.position === pickingFor))
  return allowed ? needs(game, turn.playerId) : []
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

export function usePickName() {
  const factionName = useFactionName()
  return (pick: Pick): string | number => {
    switch (pick.kind) {
      case 'faction': return shortName(factionName(pick.factionId))
      case 'slice': return sliceLetter(pick.slice)
      case 'pack': return pick.pack + 1
      case 'king': return kingById.get(pick.kingId)!.name
      case 'seat': return pick.seat + 1
    }
  }
}

export function usePickLabel() {
  const nameOf = usePickName()
  return (pick: Pick) => copy.milty.take[pick.kind](nameOf(pick))
}

export function usePickText() {
  const nameOf = usePickName()
  return (pick: Pick) => (pick.kind === 'faction' || pick.kind === 'king' ? String(nameOf(pick)) : copy.milty[pick.kind](nameOf(pick)))
}

export function packOf(game: Game, playerId: string): number | null {
  const pick = pickOf(game, playerId, 'pack')
  return pick?.kind === 'pack' ? pick.pack : null
}

export function kingOf(game: Game, playerId: string): string | null {
  const pick = pickOf(game, playerId, 'king')
  return pick?.kind === 'king' ? pick.kingId : null
}
