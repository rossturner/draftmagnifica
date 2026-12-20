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

  const points = (d: string) => [...d.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map((m): Point => [Number(m[1]), Number(m[2])])
  const length = (d: string) => points(d).reduce((sum, [x, y], i, all) => (i === 0 ? 0 : sum + Math.hypot(x - all[i - 1]![0], y - all[i - 1]![1])), 0)
  const middleOf = (d: string): Point => {
    const all = points(d)
    return [0, 1].map((axis) => all.reduce((sum, p) => sum + p[axis]!, 0) / all.length) as Point
  }

  it.each([
    ['two homes that are close together', [[500, 0], [250, 430]]],
    ['three homes on one side', [[0, -520], [-450, -260], [450, -260]]],
    ['five homes', [[0, -520], [-450, -260], [450, -260], [450, 260], [-450, 260]]],
  ] as [string, Point[]][])('gives %s equal lengths of the outline', (_, homes) => {
    const lengths = borderPaths([0, 0], homes.map((towards, i) => ({ colour: String(i), towards }))).map((p) => length(p.d))
    expect(lengths.length).toBe(homes.length)
    for (const one of lengths) expect(Math.abs(one - lengths[0]!)).toBeLessThan(1)
  })

  it('turns each colour towards its own home', () => {
    const paths = borderPaths([0, 0], [{ colour: 'left', towards: [-450, -260] }, { colour: 'top', towards: [0, -520] }, { colour: 'right', towards: [450, -260] }])
    const at = (colour: string) => middleOf(paths.find((p) => p.colour === colour)!.d)
    expect(at('top')[1]).toBeLessThan(-50)
    expect(Math.abs(at('top')[0])).toBeLessThan(5)
    expect(at('left')[0]).toBeLessThan(-30)
    expect(at('right')[0]).toBeGreaterThan(30)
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
