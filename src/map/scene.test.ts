import { describe, expect, it } from 'vitest'
import { boardBySlug } from '../../worker/map/boards.ts'
import type { GameMap } from '../../worker/map/spaces.ts'
import { type Tile, tileById } from '../../worker/map/tiles.ts'
import { layout } from './layout.ts'
import { tileSVG } from './overlay.ts'
import { asides, borderPaths, middle, type Point, tilesOn, wormColours, wormLines } from './scene.ts'

const boardMap = (slug: string): GameMap => ({ spaces: boardBySlug.get(slug)!.spaces, tiles: {}, homes: {} })
const tilesWith = (worm: string) => [...tileById.values()].filter((t) => t.worm.includes(worm))

describe('borderPaths', () => {
  it('draws one closed outline for one colour', () => {
    const [path, ...rest] = borderPaths([0, 0], [{ colour: '#fff', towards: null }])
    expect(rest).toEqual([])
    expect(path!.colour).toBe('#fff')
    expect(path!.d.startsWith('M')).toBe(true)
    expect(path!.d.endsWith('Z')).toBe(true)
    expect(path!.d.split('L').length).toBe(6)
  })

  it('shares the outline between two colours by which home each side faces', () => {
    const paths = borderPaths([0, 0], [{ colour: 'east', towards: [500, 0] }, { colour: 'west', towards: [-500, 0] }])
    expect(paths.map((p) => p.colour).sort()).toEqual(['east', 'west'])
    const centre = (colour: string) => {
      const d = paths.find((p) => p.colour === colour)!.d
      const xs = [...d.matchAll(/[ML](-?[\d.]+),/g)].map((m) => Number(m[1]))
      return xs.reduce((a, b) => a + b, 0) / xs.length
    }
    expect(centre('east')).toBeGreaterThan(0)
    expect(centre('west')).toBeLessThan(0)
    expect(paths.reduce((sum, p) => sum + (p.d.match(/M/g) ?? []).length, 0)).toBe(72)
  })

  it('splits three colours and loses no part of the outline', () => {
    const paths = borderPaths([0, 0], [{ colour: 'a', towards: [500, 0] }, { colour: 'b', towards: [-250, 430] }, { colour: 'c', towards: [-250, -430] }])
    expect(paths.length).toBe(3)
    expect(paths.reduce((sum, p) => sum + (p.d.match(/M/g) ?? []).length, 0)).toBe(72)
  })
})

describe('wormLines', () => {
  const alpha = tilesWith('alpha')
  const beta = tilesWith('beta').find((t) => !t.worm.includes('alpha'))!
  const alone = alpha.find((t) => t.worm.length === 1)!
  const place = (key: string, at: Point, tile: Tile | undefined) => ({ key, at, tile })

  it('joins the selected wormhole to every matching one and to nothing else', () => {
    const [first, second] = alpha as [Tile, Tile]
    const places = [place('a', [0, 0], first), place('b', [300, 0], second), place('c', [600, 0], beta), place('d', [900, 0], undefined)]
    const lines = wormLines(places, 'a')
    expect(lines.map((l) => l.partner)).toEqual(['b'])
    expect(lines[0]!.worm).toBe('alpha')
    const [, x, y] = layout(first).worms.find(([kind]) => kind === 'alpha')!
    expect(lines[0]!.from).toEqual([x - 100, y - 86.6])
  })

  it('draws nothing when nothing is selected or the selected system has no wormhole', () => {
    const places = [place('a', [0, 0], alone), place('b', [300, 0], alpha[1]), place('c', [600, 0], tileById.get('18'))]
    expect(wormLines(places, null)).toEqual([])
    expect(wormLines(places, 'c')).toEqual([])
  })

  it('uses the colour each symbol is drawn in', () => {
    for (const [kind, colour] of Object.entries(wormColours)) {
      const tile = tilesWith(kind)[0]
      if (tile) expect(tileSVG(tile, layout(tile), false), kind).toContain(`stroke="${colour}"`)
    }
    expect(wormColours.gamma).not.toBe(wormColours.alpha)
  })
})

describe('asides', () => {
  const map = boardMap('6-standard')
  const clear = (aside: { at: Point }) => map.spaces.every((s) => Math.hypot(middle(s)[0] - aside.at[0], middle(s)[1] - aside.at[1]) >= 190)

  it('puts nothing aside without a special home', () => {
    expect(asides(map)).toEqual([])
  })

  it('puts the Creuss and Crimson Rebellion homes aside, clear of every space', () => {
    const found = asides({ ...map, homes: { 0: '17', 1: '94' } })
    expect(found.map((a) => a.tile)).toEqual(['51', '118'])
    expect(found.every(clear)).toBe(true)
    expect(new Set(found.map((a) => a.key)).size).toBe(2)
  })
})

it('lists every tile on a map in the order of their numbers, and leaves hyperlanes unselectable', () => {
  const lane = (q: number, tile: string) => ({ q, r: 5, kind: 'lane' as const, tile, turn: 0 })
  const spaces = [{ q: 0, r: 0, kind: 'rex' as const }, lane(0, '83B'), lane(1, '119A'), lane(2, '83A'), { q: 0, r: -1, kind: 'system' as const }, { q: 1, r: 0, kind: 'system' as const }, { q: 0, r: 1, kind: 'system' as const }, { q: 0, r: -2, kind: 'home' as const, seat: 0 }, { q: 0, r: 2, kind: 'home' as const, seat: 1 }, { q: 2, r: 0, kind: 'home' as const, seat: 2 }]
  const listed = tilesOn({ spaces, tiles: { '0,-1': '4253', '1,0': '25' }, homes: { 0: '17', 1: '9' } }, ['pok', 'te', 'us'])
  expect(listed.map(({ tile, key, seat }) => [tile.id, key, seat])).toEqual([
    ['9', '0,2', 1], ['17', '0,-2', 0], ['25', '1,0', undefined], ['51', '#51', 0], ['83A', null, undefined], ['83B', null, undefined], ['112', '0,0', undefined], ['119A', null, undefined], ['4253', '0,-1', undefined],
  ])
})
