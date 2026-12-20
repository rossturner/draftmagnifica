import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { boardBySlug } from '../../worker/map/boards.ts'
import { readMap } from '../../worker/map/strings.ts'
import { usualWeights } from '../../worker/map/value.ts'
import { starting } from '../../worker/map/link.ts'
import { beforeNew, remembered, useMapEditor, working } from './useMapEditor.ts'

beforeEach(() => localStorage.clear())

const open = (text: string, expansions: ('pok' | 'te' | 'us' | 'ds')[] = ['pok']) => working({ map: readMap(text)!.map, expansions: expansions as never, weights: usualWeights })
const first = open('65 28 29 H0 30 H1 _')

const changes: Record<string, (editor: ReturnType<typeof useMapEditor>) => void> = {
  place: (editor) => editor.place('0,-1', '27'),
  swap: (editor) => editor.swap('0,-1', '1,-1'),
  lock: (editor) => editor.lock('0,-1'),
  deal: (editor) => void editor.deal('placed'),
  faction: (editor) => editor.seatFaction(0, '4'),
  balance: (editor) => editor.amend((now) => ({ ...now, map: { ...now.map, tiles: { ...now.map.tiles, '1,-1': '35' } } })),
  options: (editor) => editor.change((now) => ({ ...now, weights: { ...usualWeights, tech: 0 }, options: { ...now.options, pairs: false } })),
  import: (editor) => editor.change(() => open('45 63 4203 26 75 4205', ['pok', 'ds'])),
  'start again': (editor) => editor.change(() => working(starting(boardBySlug.get('6-standard')!))),
}

for (const [name, apply] of Object.entries(changes)) {
  it(`remembers exactly what it holds after ${name}`, () => {
    const { result } = renderHook(() => useMapEditor(() => ({ now: first, past: [] }), true))
    act(() => editor(result).place('0,-1', '27'))
    act(() => apply(editor(result)))
    expect(remembered()?.now).toEqual(result.current.now)
    expect(remembered()?.past.at(-1)).toBeDefined()
  })
}

const editor = (result: { current: ReturnType<typeof useMapEditor> }) => result.current

it('keeps at most twenty steps behind a new map, the newest ones, and keeps the steps behind an empty map', () => {
  const filled = (n: number) => ({ ...first, map: { ...first.map, tiles: { '0,-1': String(20 + n) } } })
  const past = Array.from({ length: 20 }, (_, n) => filled(n))
  const fresh = working(starting(boardBySlug.get('6-standard')!))
  const after = beforeNew({ now: filled(20), past }, fresh)
  expect(after.past).toHaveLength(20)
  expect(after.past.at(-1)).toEqual(filled(20))
  expect(after.past[0]).toEqual(filled(1))
  expect(beforeNew({ now: fresh, past }, open('27 28 29 H0 30 H1')).past).toEqual(past)
})

it('undoes one step at a time, back to the map it opened with', () => {
  const { result } = renderHook(() => useMapEditor(() => ({ now: first, past: [] }), true))
  act(() => editor(result).place('0,-1', '27'))
  const second = result.current.now
  act(() => editor(result).place('0,-1', '35'))
  act(() => editor(result).undo())
  expect(result.current.now).toEqual(second)
  act(() => editor(result).undo())
  expect(result.current.now).toEqual(first)
  expect(result.current.canUndo).toBe(false)
})
