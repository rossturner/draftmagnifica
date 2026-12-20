import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { boards } from '../../worker/map/boards.ts'
import { copy } from '../copy.ts'
import { catalogue } from '../test/fixtures.ts'
import { renderAt } from '../test/render.tsx'

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

const watchSize = () => {
  const watchers: { fire: () => void; live: boolean }[] = []
  vi.stubGlobal('ResizeObserver', class {
    watcher: { fire: () => void; live: boolean }
    constructor(callback: ResizeObserverCallback) {
      this.watcher = { fire: () => callback([], this as unknown as ResizeObserver), live: true }
      watchers.push(this.watcher)
    }
    observe() {
      queueMicrotask(() => this.watcher.live && this.watcher.fire())
    }
    unobserve() {}
    disconnect() {
      this.watcher.live = false
    }
  })
  return () => act(async () => watchers.filter((w) => w.live).forEach((w) => w.fire()))
}
const settle = () => act(async () => {})
const transform = () => screen.getByRole('group', { name: 'Map' }).querySelector('g')!.style.transform
const frame = () => screen.getByRole('group', { name: 'Map' }).parentElement!

it('lists the boards by player count with what each needs', async () => {
  renderAt('/boards')
  const nine = await screen.findByRole('region', { name: '9 players' })
  expect(within(nine).getAllByRole('link').length).toBe(2)
  expect(within(nine).getByText('54 systems, 6 for each player')).toBeTruthy()
  expect((await within(nine).findAllByText('Hyperlanes from Prophecy of Kings and Thunder’s Edge')).length).toBe(2)
})

it('says when there is no such board', async () => {
  renderAt('/boards/12-huge')
  expect(await screen.findByText('Page not found')).toBeTruthy()
})

it('names every board in the library', () => {
  for (const board of boards) expect(copy.boards.names[board.slug], board.slug).toBeTruthy()
})

it('keeps the expansion names the same as the catalogue', () => {
  for (const { id, name } of catalogue.expansions) expect(copy.expansions[id], id).toBe(name)
})

it('keeps the zoom and position when a control changes', async () => {
  const resize = watchSize()
  const { user } = renderAt('/boards/6-standard')
  await screen.findByRole('group', { name: 'Map' })
  await settle()
  await user.click(screen.getByRole('button', { name: 'Zoom in' }))
  const zoomed = transform()
  await user.click(screen.getByRole('combobox', { name: 'Borders' }))
  await user.click(await screen.findByRole('option', { name: 'No borders' }))
  await resize()
  await settle()
  expect(screen.queryByRole('button', { name: /Nearest to/ })).toBeNull()
  expect(transform()).toBe(zoomed)
})

it('selects a space by tap and clears it by tapping the background', async () => {
  const { user } = renderAt('/boards/6-standard')
  const space = await screen.findByRole('button', { name: 'System 18: Mecatol Rex' })
  expect(space.getAttribute('aria-pressed')).toBe('false')
  await user.click(space)
  expect(space.getAttribute('aria-pressed')).toBe('true')
  await user.click(frame())
  expect(space.getAttribute('aria-pressed')).toBe('false')
})

it('leaves the mouse wheel to the page and zooms on a trackpad pinch', async () => {
  renderAt('/boards/6-standard')
  await screen.findByRole('group', { name: 'Map' })
  await settle()
  const before = transform()
  expect(fireEvent.wheel(frame(), { deltaY: -100 })).toBe(true)
  expect(transform()).toBe(before)
  expect(fireEvent.wheel(frame(), { deltaY: 0, ctrlKey: true })).toBe(true)
  expect(transform()).toBe(before)
  expect(fireEvent.wheel(frame(), { deltaY: -5, ctrlKey: true })).toBe(false)
  await waitFor(() => expect(transform()).not.toBe(before))
})

it('leaves one finger to the page, and moves and zooms the board with two', async () => {
  renderAt('/boards/6-standard')
  await screen.findByRole('group', { name: 'Map' })
  await settle()
  const element = frame()
  element.setPointerCapture = () => {}
  element.hasPointerCapture = () => true
  const finger = (pointerId: number, clientX: number, clientY: number) => ({ pointerId, pointerType: 'touch', clientX, clientY, buttons: 1 })
  const parts = () => transform().match(/-?[\d.]+/g)!.map(Number)
  const before = parts()
  expect(getComputedStyle(element).touchAction).toBe('pan-y')
  fireEvent.pointerDown(element, finger(1, 100, 100))
  fireEvent.pointerMove(element, finger(1, 160, 100))
  expect(parts()).toEqual(before)
  expect(fireEvent.touchMove(element, { touches: [{}] })).toBe(true)
  expect(fireEvent.touchMove(element, { touches: [{}, {}] })).toBe(false)
  fireEvent.pointerDown(element, finger(2, 260, 100))
  fireEvent.pointerMove(element, finger(1, 190, 100))
  fireEvent.pointerMove(element, finger(2, 290, 100))
  const moved = parts()
  expect(moved[2]).toBeCloseTo(before[2]!)
  expect(moved[0]! - before[0]!).toBeCloseTo(30)
  fireEvent.pointerMove(element, finger(2, 390, 100))
  expect(parts()[2]).toBeCloseTo(before[2]! * 2)
})

it('stops dragging the board once the mouse was released outside it', async () => {
  renderAt('/boards/6-standard')
  await screen.findByRole('group', { name: 'Map' })
  await settle()
  const element = frame()
  element.setPointerCapture = () => {}
  element.hasPointerCapture = () => true
  const mouse = { pointerId: 1, pointerType: 'mouse' }
  const start = transform()
  fireEvent.pointerDown(element, { ...mouse, clientX: 100, clientY: 100, buttons: 1 })
  fireEvent.pointerMove(element, { ...mouse, clientX: 160, clientY: 100, buttons: 1 })
  const dragged = transform()
  expect(dragged).not.toBe(start)
  fireEvent.pointerMove(element, { ...mouse, clientX: 220, clientY: 100, buttons: 0 })
  expect(transform()).toBe(dragged)
})

it('opens the map builder on the board layout that is chosen', async () => {
  const { user } = renderAt('/boards')
  await user.click(await screen.findByRole('link', { name: /^With hyperlanes 20 systems/ }))
  await screen.findByRole('heading', { name: 'Map builder' })
  expect(screen.getByTestId('where').textContent).toContain('83A')
})
