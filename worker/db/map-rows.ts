import { changedWeights, type Options, type Saved } from '../map/link.ts'
import { type GameMap, type Space, spaceKey } from '../map/spaces.ts'
import { usualWeights, type Weight, type Weights } from '../map/value.ts'

type SpaceRow = { q: number; r: number; kind: 'system' | 'home' | 'lane'; tile: string | null; turn: number | null; seat: number | null; locked: number }
type OptionRow = { pairs: number; red_share: number; min_alpha: number; min_beta: number; min_legendary: number; max_legendary: number | null }

export const spaceRows = ({ map, locked }: Pick<Saved, 'map' | 'locked'>): SpaceRow[] =>
  map.spaces.flatMap((s) => {
    if (s.kind === 'rex') return []
    const tile = s.kind === 'lane' ? s.tile : s.kind === 'home' ? map.homes[s.seat] : map.tiles[spaceKey(s)]
    return { q: s.q, r: s.r, kind: s.kind, tile: tile ?? null, turn: s.kind === 'lane' ? s.turn : null, seat: s.kind === 'home' ? s.seat : null, locked: locked.includes(spaceKey(s)) ? 1 : 0 }
  })

export const optionRow = (options: Options): OptionRow => ({
  pairs: options.pairs ? 1 : 0, red_share: options.redShare, min_alpha: options.minAlpha, min_beta: options.minBeta, min_legendary: options.minLegendary, max_legendary: options.maxLegendary,
})

export const weightRows = (weights: Weights) => changedWeights(weights).map((weight) => ({ weight, value: weights[weight] }))

export const optionsFrom = (row: OptionRow): Options => ({
  pairs: row.pairs === 1, redShare: row.red_share, minAlpha: row.min_alpha, minBeta: row.min_beta, minLegendary: row.min_legendary, maxLegendary: row.max_legendary,
})

export const weightsFrom = (rows: readonly { weight: string; value: number }[]): Weights =>
  ({ ...usualWeights, ...Object.fromEntries(rows.map((w) => [w.weight as Weight, w.value])) })

export const lockedFrom = (rows: readonly SpaceRow[]) => rows.filter((s) => s.locked === 1).map(spaceKey)

export function mapFrom(rows: readonly SpaceRow[]): GameMap {
  const placed = rows.filter((s) => s.tile !== null)
  return {
    spaces: [
      { q: 0, r: 0, kind: 'rex' },
      ...rows.map(({ q, r, kind, tile, turn, seat }): Space =>
        kind === 'home' ? { q, r, kind, seat: seat! } : kind === 'lane' ? { q, r, kind, tile: tile!, turn: turn! } : { q, r, kind }),
    ],
    tiles: Object.fromEntries(placed.filter((s) => s.kind === 'system').map((s) => [spaceKey(s), s.tile!])),
    homes: Object.fromEntries(placed.filter((s) => s.kind === 'home').map((s) => [s.seat!, s.tile!])),
  }
}
