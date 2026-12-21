import { GameError } from '../draft/model.ts'
import { type Board, boardBySlug } from '../map/boards.ts'

export const MILTY_LAYOUTS: Record<number, string> = { 4: '4-hyperlanes', 5: '5-hyperlanes', 6: '6-standard', 7: '7-hyperlanes', 8: '8-hyperlanes' }

const seats = (...rows: string[]) => rows.map((row) => row.trim().split(/\s+/))

const SLOTS: Record<string, string[][]> = {
  '6-standard': seats('1,-3 0,-2 -1,-2 1,-2 0,-1', '3,-2 2,-2 2,-3 2,-1 1,-1', '2,1 2,0 3,-1 1,1 1,0', '-1,3 0,2 1,2 -1,2 0,1', '-3,2 -2,2 -2,3 -2,1 -1,1', '-2,-1 -2,0 -3,1 -1,-1 -1,0'),
  '4-hyperlanes': seats('3,-2 2,-2 2,-3 2,-1 1,-1', '2,1 2,0 3,-1 0,2 1,0', '-3,2 -2,2 -2,3 -2,1 -1,1', '-2,-1 -2,0 -3,1 0,-2 -1,0'),
  '5-hyperlanes': seats('1,-3 0,-2 -1,-2 1,-2 0,-1', '3,-2 2,-2 2,-3 2,-1 1,-1', '2,1 2,0 3,-1 0,2 1,0', '-3,2 -2,2 -2,3 -2,1 -1,1', '-2,-1 -2,0 -3,1 -1,-1 -1,0'),
  '7-hyperlanes': seats('1,-4 0,-3 -1,-3 1,-2 0,-2', '3,-2 2,-2 2,-3 2,-1 1,-1', '2,1 2,0 3,-1 1,1 1,0', '-1,4 0,3 1,3 -1,3 0,2', '-3,3 -2,3 -2,4 -2,2 -1,2', '-4,1 -2,1 -3,2 -2,0 -1,0', '-2,-2 -2,-1 -3,0 -1,-2 -1,-1'),
  '8-hyperlanes': seats('1,-4 0,-3 -1,-3 1,-3 0,-2', '3,-3 2,-3 2,-4 2,-2 1,-2', '4,-1 2,-1 3,-2 2,0 1,0', '2,2 2,1 3,0 1,2 1,1', '-1,4 0,3 1,3 -1,3 0,2', '-3,3 -2,3 -2,4 -2,2 -1,2', '-4,1 -2,1 -3,2 -2,0 -1,0', '-2,-2 -2,-1 -3,0 -1,-2 -1,-1'),
}

export const HOME_SLOTS = [0, 1, 2]
export const PATH_SLOTS = [1, 4]
export const FRONT_SLOT = 1

export const miltyPlayers = (players: number) => players in MILTY_LAYOUTS
const layoutFor = (players: number): string => {
  const slug = MILTY_LAYOUTS[players]
  if (!slug) throw new GameError('invalid', 'A Milty draft is for 4 to 8 players.', 'players')
  return slug
}

export const miltyLayout = (players: number): Board => boardBySlug.get(layoutFor(players))!
export const slotsOf = (players: number): string[][] => SLOTS[layoutFor(players)]!
