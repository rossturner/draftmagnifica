import { expect, it } from 'vitest'
import { explorerBoards, ringBoards, templateBoards } from './board-sources.ts'
import { boardBySlug, boardOf, boards } from '../../worker/map/boards.ts'
import { movesFrom, nearestSeats, neighbours, seatFacts } from '../../worker/map/moves.ts'
import { fitPrintedLanes, ringOrder, sameLanes, type Space, spaceKey, turned } from '../../worker/map/spaces.ts'
import { tileById } from '../../worker/map/tiles.ts'
import { readMap, writeMap } from '../../worker/map/strings.ts'

const facts = (slug: string) => seatFacts(boardBySlug.get(slug)!.spaces)

type Mark = { kind: 'rex' | 'system' | 'home' } | { kind: 'lane'; lanes: string }
const entry = (key: string, mark: Mark): [string, Mark] => [key, mark]
const pattern = (lanes: number[][]) => lanes.map((lane) => [...lane].sort().join('')).sort().join(' ')
const laneKey = (tile: string, turn: number) => pattern(turned(tileById.get(tile)!.lanes!, turn))
const explorerEdge = (edge: number) => (edge + 2) % 6
const explorerKind = { rex: 'rex', home: 'home', slot: 'system', hyp: 'lane' } as const
const cellAt = (pos: string) => {
  const ring = Number(pos[0])
  return ring === 0 ? { q: 0, r: 0 } : ringOrder(ring)[3 * (ring - 1) * ring + Number(pos.slice(1)) - 1]!
}

const sourceOf = (slug: string): Map<string, Mark> => {
  if (templateBoards[slug]) {
    const { plain, tokens } = templateBoards[slug]
    return new Map(
      tokens.split(' ').map((token) => {
        const [, pos = '', , tile] = token.match(/^(\d{3})(=(\w+))?/)!
        const lane = tile?.match(/^(\d+)([abAB])(\d)$/)
        if (pos === '000') return entry(spaceKey(cellAt(pos)), { kind: 'rex' })
        if (token.includes('*')) return entry(spaceKey(cellAt(pos)), { kind: 'home' })
        if (lane && !plain) return entry(spaceKey(cellAt(pos)), { kind: 'lane', lanes: laneKey(lane[1] + lane[2]!.toUpperCase(), Number(lane[3])) })
        return entry(spaceKey(cellAt(pos)), { kind: 'system' })
      }),
    )
  }
  if (ringBoards[slug]) {
    const { rings, homes, closed, lanes } = ringBoards[slug]
    const cells = [{ q: 0, r: 0 }, ...ringOrder(rings)]
    return new Map(
      cells.flatMap((at, i) => {
        if (closed.includes(i)) return []
        const key = spaceKey(at)
        if (i === 0) return [entry(key, { kind: 'rex' })]
        if (homes.includes(i)) return [entry(key, { kind: 'home' })]
        const lane = lanes[i]
        return [lane ? entry(key, { kind: 'lane', lanes: laneKey(lane[0], lane[1]) }) : entry(key, { kind: 'system' })]
      }),
    )
  }
  return new Map(
    explorerBoards[slug]!.cells.map(([q, r, kind, lanes]) =>
      entry(spaceKey({ q, r }), explorerKind[kind as keyof typeof explorerKind] === 'lane' ? { kind: 'lane', lanes: pattern(lanes!.map((lane) => lane.map(explorerEdge))) } : { kind: explorerKind[kind as keyof typeof explorerKind] as 'rex' | 'system' | 'home' }),
    ),
  )
}

it('matches every board to the source it was made from', () => {
  expect(Object.keys({ ...templateBoards, ...ringBoards, ...explorerBoards }).sort()).toEqual(boards.map((b) => b.slug).sort())
  for (const board of boards) {
    const actual = new Map(board.spaces.map((s) => entry(spaceKey(s), s.kind === 'lane' ? { kind: 'lane', lanes: laneKey(s.tile, s.turn) } : { kind: s.kind })))
    expect(actual, board.slug).toEqual(sourceOf(board.slug))
  }
})

it('keeps the explorer neighbour lists for the 9-player boards', () => {
  for (const [slug, { adj }] of Object.entries(explorerBoards)) {
    const near = neighbours(boardBySlug.get(slug)!.spaces)
    expect([...near.keys()].sort(), slug).toEqual(Object.keys(adj).sort())
    for (const [key, list] of Object.entries(adj)) expect([...near.get(key)!].sort(), `${slug} ${key}`).toEqual([...list].sort())
  }
})

it('keeps board names out of the library', () => {
  expect(Object.keys(boards[0]!).sort()).toEqual(['seats', 'slug', 'spaces'])
})

it('writes a map from its spaces and tiles alone', () => {
  const board = boardBySlug.get('6-standard')!
  expect(readMap(writeMap({ spaces: board.spaces, tiles: {} }))!.map.spaces).toEqual(board.spaces)
})

it('orders spaces ring by ring, clockwise from the top', () => {
  expect(ringOrder(2).map(spaceKey)).toEqual(['0,-1', '1,-1', '1,0', '0,1', '-1,1', '-1,0', '0,-2', '1,-2', '2,-2', '2,-1', '2,0', '1,1', '0,2', '-1,2', '-2,2', '-2,1', '-2,0', '-1,-1'])
})

it('has boards for 3 to 9 players with the right number of systems', () => {
  const systems = Object.fromEntries(boards.map((b) => [b.slug, b.spaces.filter((s) => s.kind === 'system').length]))
  expect(systems).toEqual({
    '3-standard': 24, '4-standard': 32, '4-hyperlanes': 20, '4-trimmed': 22, '5-standard': 31, '5-hyperlanes': 25, '6-standard': 30,
    '7-standard': 47, '7-hyperlanes': 35, '7-no-hyperlanes': 44, '8-standard': 52, '8-hyperlanes': 40, '9-six-each': 54, '9-seven-each': 63,
  })
  expect(boards.every((b) => b.slug.startsWith(String(b.seats)))).toBe(true)
})

it('uses every printed hyperlane tile once at most and lets every seat reach Mecatol Rex', () => {
  for (const board of boards) {
    const numbers = board.spaces.flatMap((s) => (s.kind === 'lane' ? [s.tile.slice(0, -1)] : []))
    expect(new Set(numbers).size, board.slug).toBe(numbers.length)
    expect(seatFacts(board.spaces).every((s) => Number.isFinite(s.rex)), board.slug).toBe(true)
  }
})

it('numbers homes clockwise from the top', () => {
  const homes = boardBySlug.get('6-standard')!.spaces.filter((s) => s.kind === 'home').sort((a, b) => a.seat - b.seat)
  expect(homes.map(spaceKey)).toEqual(['0,-3', '3,-3', '3,0', '0,3', '-3,3', '-3,0'])
})

it('gives each seat on the standard board four systems and two halves', () => {
  const nearest = [...nearestSeats(boardBySlug.get('6-standard')!.spaces).values()]
  expect(nearest.filter((s) => s.length === 1 && s[0] === 0).length).toBe(4)
  expect(nearest.filter((s) => s.length === 2 && s.includes(0)).length).toBe(2)
  expect(facts('6-standard').map((s) => s.share)).toEqual([5, 5, 5, 5, 5, 5])
})

it('keeps the two 9-player boards even', () => {
  for (const [slug, share] of [['9-six-each', 6], ['9-seven-each', 7]] as const) {
    expect(facts(slug).map((s) => [Number(s.share.toFixed(6)), s.rex])).toEqual(Array.from({ length: 9 }, () => [share, 4]))
  }
})

it('counts a hyperlane as joining the spaces at its ends and not as a space', () => {
  const spaces: Space[] = [{ q: 0, r: 0, kind: 'rex' }, { q: 0, r: -1, kind: 'lane', tile: '83A', turn: 2 }, { q: 0, r: -2, kind: 'system' }, { q: 1, r: -1, kind: 'system' }]
  const near = neighbours(spaces)
  expect(near.get('0,0')).toEqual(expect.arrayContaining(['0,-2', '1,-1']))
  expect(movesFrom(near, '0,-2').get('1,-1')).toBe(2)
  expect(near.has('0,-1')).toBe(false)
})

it('follows hyperlanes that run into each other', () => {
  const spaces: Space[] = [{ q: 0, r: 0, kind: 'rex' }, { q: 0, r: -1, kind: 'lane', tile: '83A', turn: 2 }, { q: 0, r: -2, kind: 'lane', tile: '84A', turn: 1 }, { q: 0, r: -3, kind: 'system' }]
  expect(neighbours(spaces).get('0,0')).toEqual(['0,-3'])
})

it('swaps repeated hyperlanes for printed tiles with the same lanes', () => {
  const repeat = (n: number): Space[] => Array.from({ length: n }, (_, i) => ({ q: i, r: 0, kind: 'lane', tile: '84A', turn: 0 }))
  const four = fitPrintedLanes(repeat(4))
  expect(four.buildable).toBe(true)
  expect(four.spaces.flatMap((s) => (s.kind === 'lane' ? [s.tile] : [])).sort()).toEqual(['119A', '120A', '83A', '84A'])
  expect(fitPrintedLanes(repeat(5))).toEqual({ buildable: false, spaces: repeat(5) })
  expect(sameLanes('84A', 0)).toContainEqual({ tile: '83A', turn: 1 })
})

it('writes and reads every board without change', () => {
  for (const board of boards) {
    const text = writeMap({ spaces: board.spaces, tiles: {} })
    expect(readMap(text)!.map.spaces, board.slug).toEqual(board.spaces)
  }
})

it('recognises the board under a map', () => {
  for (const board of boards) expect(boardOf(readMap(writeMap({ spaces: board.spaces, tiles: { '0,-1': '27' } }))!.map.spaces)?.slug).toBe(board.slug)
  expect(boardOf(readMap('_,_,_,_,_,_')!.map.spaces)).toBeNull()
  expect(boardOf([])).toBeNull()
})
