import { boardBySlug } from '../map/boards.ts'
import type { GameMap } from '../map/spaces.ts'
import { tileById } from '../map/tiles.ts'
import { inFull, ingredients, measure, type SeatReport, seatReports, systemParts, usualWeights } from '../map/value.ts'
import { slotsOf } from './slots.ts'
import { type Style, styleSlots } from './styles.ts'

const board = boardBySlug.get('6-standard')!
const keys = slotsOf(6)[0]!
const measured = measure({ spaces: board.spaces, tiles: {}, homes: {} }, usualWeights, inFull)
const first = measured.homes.findIndex((home) => home.seat === 0)

const placed = (tiles: readonly string[], style: Style) => Object.fromEntries(tiles.map((tile, i) => [keys[styleSlots[style][i]!]!, tile]))

export const sliceMap = (tiles: readonly string[], style: Style = 'milty'): GameMap => ({ spaces: board.spaces, tiles: placed(tiles, style), homes: {} })

export const sliceValue = (tiles: readonly string[], style: Style = 'milty'): number => measured.values(placed(tiles, style))[first]!

export const sliceReport = (tiles: readonly string[], style: Style = 'milty'): SeatReport => seatReports(sliceMap(tiles, style), usualWeights, inFull).find((report) => report.seat === 0)!

const systemValue = (id: string) => {
  const parts = systemParts(tileById.get(id)!)
  return ingredients.reduce((sum, name) => sum + parts[name], 0)
}

export const wedgeValue = (ring: string, left: string, right: string): number => systemValue(ring) + (systemValue(left) + systemValue(right)) / 2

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
