import { act, render, screen } from '@testing-library/react'
import { useEffect } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { afterResize, useBoardView, type View } from './useBoardView.ts'
import type { Point } from './scene.ts'

const view: View = { x: 300, y: 300, k: 2.73 }
const tall = { width: 600, height: 600 }
const short = { width: 600, height: 100 }

it('brings a space that was in view back into view when the board gets smaller', () => {
  expect(afterResize(view, [0, 0], tall, short)).not.toEqual(view)
})

it('leaves the view alone when the space was already out of view at the old size', () => {
  expect(afterResize(view, [0, -250], tall, short)).toEqual(view)
})

it('leaves the view alone when the space is still in view', () => {
  expect(afterResize(view, [0, 0], tall, { width: 600, height: 560 })).toEqual(view)
})

const phone = { width: 368, height: 702 }
const phoneWithPanel = { width: 368, height: 378 }
const fitted: View = { x: 184, y: 351, k: 368 / 1120 }
const centreOf = (v: View, at: Point) => [v.x + v.k * at[0], v.y + v.k * at[1]] as const
const expectComfortable = (v: View, at: Point) => {
  const [x, y] = centreOf(v, at)
  const [reach, height] = [100 * v.k, 86.6 * v.k]
  const [width, tall] = [phoneWithPanel.width, phoneWithPanel.height]
  if (2 * reach <= width) expect([x - reach >= 0, x + reach <= width]).toEqual([true, true])
  else expect([x > 0, x < width]).toEqual([true, true])
  if (2 * height <= tall) expect([y - height >= 0, y + height <= tall]).toEqual([true, true])
  else expect([y > 0, y < tall]).toEqual([true, true])
}

it.each<[string, Point]>([
  ['left', [-450, 86.6]],
  ['right', [450, 86.6]],
  ['top', [0, -519.6]],
  ['bottom', [0, 519.6]],
])('keeps a space at the %s edge of a fitted board in view when the panel opens', (_, at) => {
  expectComfortable(afterResize(fitted, at, phone, phoneWithPanel), at)
})

it.each<[string, View]>([
  ['left', { x: -95, y: 200, k: 1 }],
  ['right', { x: 463, y: 200, k: 1 }],
  ['top', { x: 184, y: -80, k: 1 }],
  ['bottom', { x: 184, y: 782, k: 1 }],
  ['bottom, zoomed in further', { x: 184, y: 882, k: 2.2 }],
])('keeps a space in view when only a sliver of it showed at the %s', (_, v) => {
  expectComfortable(afterResize(v, [0, 0], phone, phoneWithPanel), [0, 0])
})

it.each<[string, View]>([
  ['left', { x: -101, y: 200, k: 1 }],
  ['right', { x: 469, y: 200, k: 1 }],
  ['top', { x: 184, y: -87, k: 1 }],
  ['bottom', { x: 184, y: 789, k: 1 }],
  ['corner', { x: -70, y: -70, k: 1 }],
  ['bottom, zoomed out', { x: 184, y: 735, k: 0.33 }],
])('does not bring back a space panned wholly past the %s', (_, v) => {
  expect(afterResize(v, [0, 0], phone, phoneWithPanel)).toEqual(v)
})

it('does not move a fitted board when the space stays comfortably in view', () => {
  expect(afterResize(fitted, [0, -173.2], phone, phoneWithPanel)).toEqual(fitted)
})

it.each<[string, Point]>([
  ['left', [-450, -86.6]],
  ['right', [450, -86.6]],
])('does not move the map for a space in the %s column that is wholly in view', (_, at) => {
  expect(afterResize(fitted, at, phone, phoneWithPanel)).toEqual(fitted)
})

it('moves the map only as far as needed to show the whole space with a small margin', () => {
  const moved = afterResize({ x: 184, y: 300, k: 1 }, [0, 0], phone, phoneWithPanel)
  expect(moved.x).toBe(184)
  expect(moved.y).toBeCloseTo(378 - 8 - 86.6)
  const left = afterResize({ x: 90, y: 200, k: 1 }, [0, 0], phone, phoneWithPanel)
  expect(left.x).toBeCloseTo(108)
  expect(left.y).toBe(200)
})

it('moves a tapped space that falls wholly outside the smaller board only as far as needed', () => {
  const moved = afterResize({ x: 184, y: 600, k: 1 }, [0, 0], phone, phoneWithPanel)
  expect(moved.x).toBe(184)
  expect(moved.y).toBeCloseTo(378 - 8 - 86.6)
})

const bounds = { left: -100, right: 100, top: -100, bottom: 100 }
let size = tall
let fire: () => void = () => {}

function Probe({ at, reveal = false }: { at: Point | null; reveal?: boolean }) {
  const { frame, view, bring } = useBoardView({ bounds, selectedAt: at })
  useEffect(() => {
    if (reveal && at) bring(at)
  }, [reveal, at, bring])
  return <div ref={frame} data-testid="frame" data-view={JSON.stringify(view)} />
}
const shown = () => JSON.parse(screen.getByTestId('frame').dataset.view!) as View

const stub = () => {
  size = tall
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => size.width)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => size.height)
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: ResizeObserverCallback) {
      fire = () => callback([], this as unknown as ResizeObserver)
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  })
}
afterEach(() => vi.unstubAllGlobals())

it('keeps a selected space in view when the board shrinks, as when the panel opens', async () => {
  stub()
  render(<Probe at={[0, 0]} />)
  await act(async () => {})
  const before = shown()
  size = short
  await act(async () => fire())
  expect(shown()).not.toEqual(before)
})

it('does not drag the view back to a selected space that was panned out of view', async () => {
  stub()
  render(<Probe at={[0, -250]} />)
  await act(async () => {})
  const before = shown()
  size = short
  await act(async () => fire())
  expect(shown()).toEqual(before)
})

it('keeps a space at the edge of the board in view when the board shrinks', async () => {
  stub()
  render(<Probe at={[-100, 0]} />)
  await act(async () => {})
  size = short
  await act(async () => fire())
  const [x, y] = centreOf(shown(), [-100, 0])
  expect(x - 100 * shown().k).toBeGreaterThanOrEqual(0)
  expect(x + 100 * shown().k).toBeLessThanOrEqual(600)
  expect(y).toBeCloseTo(50)
})

it('brings a space chosen from the problem list into view as the panel opens', async () => {
  stub()
  const far: Point = [0, -250]
  const { rerender } = render(<Probe at={null} />)
  await act(async () => {})
  size = short
  rerender(<Probe at={far} reveal />)
  await act(async () => fire())
  expect(centreOf(shown(), far)).toEqual([300, 50])
})

it('fits the board to its new size when nothing is selected', async () => {
  stub()
  render(<Probe at={null} />)
  await act(async () => {})
  size = { width: 600, height: 220 }
  await act(async () => fire())
  expect(shown()).toEqual({ x: 300, y: 110, k: 1 })
})
