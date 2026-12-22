import type { Game, MiltyPick } from '../draft/model.ts'

export const pickOf = (game: Game, playerId: string, kind: MiltyPick['kind']) => game.draftState?.picks.find((p) => p.playerId === playerId && p.kind === kind)

export const everyPickMade = (game: Game) => game.draftState!.picks.length === game.players.length * 3
