import { type Game, GameError } from '../draft/model.ts'

export const inPlay = (game: Game) => game.records.length > 0
export const playLocked = () => new GameError('conflict', 'The game is in play. Restart the draft to change this.')
