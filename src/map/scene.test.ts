import { describe, expect, it } from 'vitest'
import { boardBySlug } from '../../worker/map/boards.ts'
import { laneRoutes } from '../../worker/map/moves.ts'
import { type GameMap, spaceKey } from '../../worker/map/spaces.ts'
import { type Tile, tileById } from '../../worker/map/tiles.ts'
import { layout } from './layout.ts'
import { tileSVG } from './overlay.ts'
import { asides, borderPaths, lanePaths, middle, type Point, seatColours, seatEdge, wormColours, wormLines } from './scene.ts'
import { playerColours } from '../theme.ts'

const boardMap = (slug: string): GameMap => ({ spaces: boardBySlug.get(slug)!.spaces, tiles: {}, homes: {} })
const tilesWith = (worm: string) => [...tileById.values()].filter((t) => t.worm.includes(worm))

describe('borderPaths', () => {
  it('gives the seats the colours of the player pieces, those of the base game first', () => {
    expect(seatColours).toEqual(['red', 'blue', 'yellow', 'purple', 'green', 'black', 'orange', 'pink', 'grey'].map((id) => playerColours[id]))
  })

  it('edges black in a light colour and the others in a dark one', () => {
    expect(seatColours.filter((colour) => seatEdge(colour) === seatEdge(playerColours.black!))).toEqual([playerColours.black])
  })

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

  it('puts nothing aside with only the base game and no special homes', () => {
    expect(asides(map, [])).toEqual([])
  })

  it('puts Mallice aside with Prophecy of Kings, clear of every space', () => {
    const found = asides(map, ['pok'])
    expect(found.map((a) => a.tile)).toEqual(['82'])
    expect(found.every(clear)).toBe(true)
  })

  it('adds the tiles that go with the Mahact and Ghoti homes', () => {
    const found = asides({ ...map, homes: { 0: '17', 1: '94' } }, ['pok'])
    expect(found.map((a) => a.tile)).toEqual(['82', '51', '118'])
    expect(found.every(clear)).toBe(true)
    expect(new Set(found.map((a) => a.key)).size).toBe(3)
  })
})

describe('lanePaths', () => {
  it('draws one path for each route, starting and ending on a lane', () => {
    const map = boardMap('4-hyperlanes')
    const routes = laneRoutes(map.spaces)
    const paths = lanePaths(map)
    expect(routes.length).toBeGreaterThan(0)
    expect(paths.length).toBe(routes.length)
    const at = new Map(map.spaces.map((s) => [spaceKey(s), middle(s)]))
    paths.forEach((d, i) => {
      expect(d.startsWith(`M${at.get(routes[i]!.from)}`)).toBe(true)
      expect(d.endsWith(`L${at.get(routes[i]!.to)}`)).toBe(true)
      expect((d.match(/Q/g) ?? []).length).toBe(routes[i]!.through.length)
    })
  })

  it('draws nothing on a board without hyperlanes', () => {
    expect(lanePaths(boardMap('6-standard'))).toEqual([])
  })
})
