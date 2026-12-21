import { boardBySlug } from '../map/boards.ts'
import type { GameMap } from '../map/spaces.ts'
import { tileById } from '../map/tiles.ts'
import { measure, type SeatReport, seatReports } from '../map/value.ts'
import { slotsOf } from './slots.ts'

const board = boardBySlug.get('6-standard')!
const keys = slotsOf(6)[0]!
const measured = measure({ spaces: board.spaces, tiles: {}, homes: {} })
const first = measured.homes.findIndex((home) => home.seat === 0)

const placed = (tiles: readonly string[]) => Object.fromEntries(tiles.map((tile, i) => [keys[i]!, tile]))

export const sliceMap = (tiles: readonly string[]): GameMap => ({ spaces: board.spaces, tiles: placed(tiles), homes: {} })

export const sliceValue = (tiles: readonly string[]): number => measured.values(placed(tiles))[first]!

export const sliceReport = (tiles: readonly string[]): SeatReport => seatReports(sliceMap(tiles)).find((report) => report.seat === 0)!

export function optimal(tiles: readonly string[]) {
  const sum = { resources: 0, influence: 0, flex: 0 }
  for (const id of tiles) {
    for (const planet of tileById.get(id)?.planets ?? []) {
      if (planet.res > planet.inf) sum.resources += planet.res
      else if (planet.inf > planet.res) sum.influence += planet.inf
      else sum.flex += planet.res
    }
  }
  return sum
}
