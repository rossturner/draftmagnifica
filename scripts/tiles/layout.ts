import { layout as place, type Placed as Spot } from '../../src/map/layout.ts'
import type { Tile } from './tiles.ts'

export { CY, HEX } from '../../src/map/layout.ts'
export type Placed = Spot & { cols: string[]; pc: string[]; gi: string }
export type Plan = { seed: number; all: Placed[]; planets: Placed[]; stations: Placed[]; worms: [kind: string, x: number, y: number, r: number][]; rift: number[] | null; occ: number[][] }

export const layout = (t: Tile) => place(t) as Plan
