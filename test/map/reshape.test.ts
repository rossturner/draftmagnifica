import { expect, it } from 'vitest'
import { boardBySlug, boards } from '../../worker/map/boards.ts'
import { addRing, emptyPositions, laneKinds, lanesLeft, MAX_SEATS, moveHome, removeRing, setSpace } from '../../worker/map/reshape.ts'
import { fitPrintedLanes, type GameMap, ringOf, sameLanes, type Space, spaceKey } from '../../worker/map/spaces.ts'
import { readMap, writeMap } from '../../worker/map/strings.ts'

const map = (slug = '6-standard', tiles: Record<string, string> = {}, homes: Record<number, string> = {}): GameMap => ({ spaces: boardBySlug.get(slug)!.spaces, tiles, homes })
const at = (key: string) => ({ q: Number(key.split(',')[0]), r: Number(key.split(',')[1]) })
const space = (m: GameMap, key: string) => m.spaces.find((s) => spaceKey(s) === key)
const seats = (m: GameMap) => m.spaces.flatMap((s) => (s.kind === 'home' ? [`${s.seat}:${spaceKey(s)}`] : [])).sort()
const count = (m: GameMap) => m.spaces.length

it('adds a space and removes one with its tile', () => {
  const start = map('6-standard', { '0,-1': '27', '0,-2': '28' })
  expect(space(setSpace(start, at('0,-4'), { kind: 'system' }), '0,-4')?.kind).toBe('system')
  const removed = setSpace(start, at('0,-1'), null)
  expect(space(removed, '0,-1')).toBeUndefined()
  expect(removed.tiles).toEqual({ '0,-2': '28' })
  expect(start.tiles).toEqual({ '0,-1': '27', '0,-2': '28' })
})

it('returns the same map when nothing changes', () => {
  const start = map('6-standard', { '0,-1': '27' })
  expect(setSpace(start, at('0,-1'), { kind: 'system' })).toBe(start)
  expect(setSpace(start, at('0,-3'), { kind: 'home' })).toBe(start)
  expect(setSpace(start, at('0,-5'), null)).toBe(start)
  expect(moveHome(start, '0,-3', '0,-3')).toBe(start)
  expect(moveHome(start, '0,-1', '0,-2')).toBe(start)
})

it('never changes Mecatol Rex and keeps at least one other space', () => {
  const start = map()
  for (const content of [null, { kind: 'system' }, { kind: 'home' }] as const) expect(setSpace(start, at('0,0'), content)).toBe(start)
  expect(moveHome(start, '0,-3', '0,0')).toBe(start)
  const small: GameMap = { spaces: [{ q: 0, r: 0, kind: 'rex' }, { q: 0, r: -1, kind: 'system' }], tiles: {}, homes: {} }
  expect(setSpace(small, at('0,-1'), null)).toBe(small)
  expect(removeRing(small)).toBe(small)
})

it('numbers the seats clockwise and keeps each faction at its home when homes are added and removed', () => {
  const start = map('6-standard', {}, { 0: '1', 1: '2', 5: '3' })
  expect(seats(start)[0]).toBe('0:0,-3')
  const fewer = setSpace(start, at('0,-3'), { kind: 'system' })
  expect(seats(fewer)).toHaveLength(5)
  expect(fewer.homes).toEqual({ 0: '2', 4: '3' })
  const back = setSpace(fewer, at('0,-3'), { kind: 'home' })
  expect(seats(back)).toEqual(seats(start))
  expect(back.homes).toEqual({ 1: '2', 5: '3' })
})

it('has no more homes than there are player colours', () => {
  let now = map('9-six-each')
  expect(seats(now)).toHaveLength(MAX_SEATS)
  now = setSpace(now, at('0,-1'), { kind: 'home' })
  expect(seats(now)).toHaveLength(MAX_SEATS)
})

it('moves a home with its faction and leaves a space for a system behind', () => {
  const start = map('6-standard', { '0,-2': '27' }, { 0: '1' })
  const moved = moveHome(start, '0,-3', '0,-2')
  expect(space(moved, '0,-3')?.kind).toBe('system')
  expect(space(moved, '0,-2')?.kind).toBe('home')
  expect(moved.homes).toEqual({ 0: '1' })
  expect(moved.tiles).toEqual({})
  const swapped = moveHome({ ...start, homes: { 0: '1', 1: '2' } }, '0,-3', '3,-3')
  expect(seats(swapped)).toEqual(seats(start))
  expect(swapped.homes).toEqual({ 0: '2', 1: '1' })
})

it('places a hyperlane, dropping the tile under it, and uses another printed tile when the first is taken', () => {
  const start = map('6-standard', { '0,-1': '27' })
  const one = setSpace(start, at('0,-1'), { kind: 'lane', tile: '85A', turn: 2 })
  expect(space(one, '0,-1')).toMatchObject({ kind: 'lane', tile: '85A', turn: 2 })
  expect(one.tiles).toEqual({})
  const two = setSpace(one, at('0,1'), { kind: 'lane', tile: '85A', turn: 2 })
  const second = space(two, '0,1') as Space & { kind: 'lane' }
  expect(second.tile).not.toBe('85A')
  expect(sameLanes('85A', 2)).toContainEqual({ tile: second.tile, turn: second.turn })
  expect(fitPrintedLanes(two.spaces).spaces).toEqual(two.spaces)
})

it('refuses a hyperlane that the game has no tile left for', () => {
  let now = map()
  const free = now.spaces.filter((s) => s.kind === 'system')
  let placed = 0
  for (const s of free) {
    const next = setSpace(now, s, { kind: 'lane', tile: '89A', turn: 0 })
    if (next === now) break
    now = next
    placed++
  }
  expect(placed).toBe(1)
  expect(lanesLeft(now.spaces, '89A')).toBe(0)
  expect(lanesLeft(map().spaces, '89A')).toBe(1)
  expect(setSpace(now, at('0,-2'), { kind: 'lane', tile: '89B', turn: 0 })).not.toBe(now)
})

it('turns a hyperlane even when no more of its kind are left', () => {
  const start = setSpace(map(), at('0,-1'), { kind: 'lane', tile: '89A', turn: 0 })
  expect(space(setSpace(start, at('0,-1'), { kind: 'lane', tile: '89A', turn: 1 }), '0,-1')).toMatchObject({ tile: '89A', turn: 1 })
})

it('lists each shape of hyperlane once', () => {
  const kinds = laneKinds.map((k) => k.tile)
  expect(new Set(kinds).size).toBe(kinds.length)
  for (const kind of laneKinds) {
    const same = [0, 1, 2, 3, 4, 5].flatMap((turn) => sameLanes(kind.tile, turn).map((s) => s.tile))
    expect(kinds.filter((k) => same.includes(k))).toEqual([kind.tile])
    expect([...kind.same].sort()).toEqual([...new Set(same)].sort())
  }
  expect(laneKinds.flatMap((k) => k.same)).toHaveLength(30)
})

it('adds a whole ring and removes it again', () => {
  const start = map('6-standard', { '0,-1': '27' })
  const more = addRing(start)
  expect(count(more)).toBe(count(start) + 24)
  expect(more.tiles).toEqual(start.tiles)
  expect(writeMap(removeRing(more))).toBe(writeMap(start))
  const inner = removeRing(start)
  expect(Math.max(...inner.spaces.map(ringOf))).toBe(2)
  expect(seats(inner)).toEqual([])
})

it('completes the outer ring first when it has gaps', () => {
  const start = map('4-trimmed')
  const outer = Math.max(...start.spaces.map(ringOf))
  expect(Math.max(...addRing(start).spaces.map(ringOf))).toBe(outer)
  expect(emptyPositions(addRing(start).spaces).every((p) => ringOf(p) === outer + 1)).toBe(true)
})

it('stops at six rings', () => {
  let now = map()
  for (let i = 0; i < 10; i++) now = addRing(now)
  expect(Math.max(...now.spaces.map(ringOf))).toBe(6)
  expect(emptyPositions(now.spaces)).toEqual([])
  expect(addRing(now)).toBe(now)
})

it('offers the gaps and the next ring as positions', () => {
  const shown = emptyPositions(map('4-trimmed').spaces)
  const taken = new Set(map('4-trimmed').spaces.map(spaceKey))
  expect(shown).toHaveLength(3 * 4 * 5 + 1 - taken.size)
  expect(shown.some((p) => taken.has(spaceKey(p)))).toBe(false)
})

it('makes maps that the link can hold', () => {
  for (const board of boards) {
    const changed = addRing(setSpace(setSpace(map(board.slug), at('0,-1'), { kind: 'lane', tile: '85A', turn: 1 }), at('0,-2'), { kind: 'system' }))
    const text = writeMap(changed)
    expect(writeMap(readMap(text)!.map), board.slug).toBe(text)
  }
})
