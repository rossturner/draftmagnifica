import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { boards } from '../../worker/map/boards.ts'
import { tileById } from '../../worker/map/tiles.ts'
import { copy } from '../copy.ts'
import { catalogue } from '../test/fixtures.ts'
import { refuse, renderAt } from '../test/render.tsx'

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

it('draws the lanes of each hyperlane on a card, turned as they are on the board', async () => {
  renderAt('/boards')
  const card = await screen.findByRole('link', { name: /^With hyperlanes 20 systems/ })
  const lanes = [...card.querySelectorAll('[data-lanes]')]
  const placed = boards.find((b) => b.slug === '4-hyperlanes')!.spaces.flatMap((s) => (s.kind === 'lane' ? [s] : []))
  expect(lanes.map((g) => g.getAttribute('data-lanes')).sort()).toEqual(placed.map((s) => s.tile).sort())
  for (const { tile, turn } of placed) {
    const drawn = lanes.find((g) => g.getAttribute('data-lanes') === tile)!
    expect(drawn.getAttribute('transform')).toContain(`rotate(${turn * 60})`)
    expect(drawn.querySelectorAll('path').length).toBe(tileById.get(tile)!.lanes!.length)
  }
})

it('compares the seats of an even board', async () => {
  renderAt('/boards/9-six-each')
  expect(await screen.findByText('Every seat has the same numbers.')).toBeTruthy()
  expect(screen.getByRole('row', { name: /Share of systems by nearest home 6 6 6/ })).toBeTruthy()
})

it('says how many numbers differ on an uneven board', async () => {
  renderAt('/boards/5-standard')
  expect(await screen.findByText(/^The highlighted rows differ between seats: moves to the neighbour on the left, .* and share of systems by nearest home\.$/)).toBeTruthy()
})

it('names the one row that differs on a board where only one does', async () => {
  renderAt('/boards/9-seven-each')
  expect(await screen.findByText('The highlighted row differs between seats: systems 3 moves away.')).toBeTruthy()
})

it('reads out which seat a space is nearest to', async () => {
  renderAt('/boards/6-standard')
  expect(await screen.findByRole('button', { name: 'Empty space for a system. Nearest to seats 1 and 2' })).toBeTruthy()
})

it('says when there is no such board', async () => {
  renderAt('/boards/12-huge')
  expect(await screen.findByText('Page not found')).toBeTruthy()
})

it('names every board in the library', () => {
  for (const board of boards) expect(copy.boards.names[board.slug], board.slug).toBeTruthy()
})

it('shows what a board needs even when the catalogue cannot be loaded', async () => {
  renderAt('/boards', { 'GET /api/catalogue': () => refuse(500, 'Down') })
  const nine = await screen.findByRole('region', { name: '9 players' })
  expect((await within(nine).findAllByText('Hyperlanes from Prophecy of Kings and Thunder’s Edge')).length).toBe(2)
})

it('keeps the expansion names the same as the catalogue', () => {
  for (const { id, name } of catalogue.expansions) expect(copy.expansions[id], id).toBe(name)
})

it('draws Mecatol Rex as 112 on a board that needs Thunder’s Edge and as 18 otherwise', async () => {
  renderAt('/boards/9-six-each')
  expect(await screen.findByRole('button', { name: /^System 112/ })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /^System 18:/ })).toBeNull()
})

it('draws Mecatol Rex as 18 on a board with no Thunder’s Edge hyperlanes', async () => {
  renderAt('/boards/6-standard')
  expect(await screen.findByRole('button', { name: /^System 18:/ })).toBeTruthy()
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

it('keeps the zoom and position when the background is tapped', async () => {
  const resize = watchSize()
  const { user } = renderAt('/boards/6-standard')
  await screen.findByRole('group', { name: 'Map' })
  await settle()
  await user.click(screen.getByRole('button', { name: 'Zoom in' }))
  const zoomed = transform()
  await user.click(frame())
  await resize()
  expect(transform()).toBe(zoomed)
})

it('fits the board again when the frame changes size and nothing is selected', async () => {
  const resize = watchSize()
  let width = 800
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(() => width)
  const { user } = renderAt('/boards/6-standard')
  await screen.findByRole('group', { name: 'Map' })
  await settle()
  await user.click(screen.getByRole('button', { name: 'Zoom in' }))
  const zoomed = transform()
  width = 500
  await resize()
  expect(transform()).not.toBe(zoomed)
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

it('moves between spaces with the arrow keys and selects with Enter', async () => {
  const { user } = renderAt('/boards/6-standard')
  const start = await screen.findByRole('button', { name: 'System 18: Mecatol Rex' })
  start.focus()
  await user.keyboard('{ArrowRight}')
  const next = document.activeElement as SVGElement
  expect(next.getAttribute('data-space')).not.toBe('0,0')
  expect(next.getAttribute('data-space')).toBeTruthy()
  await user.keyboard('{Enter}')
  expect(next.getAttribute('aria-pressed')).toBe('true')
})

it('shows the nearest home on spaces and stops when borders are turned off', async () => {
  const { user } = renderAt('/boards/6-standard')
  expect((await screen.findAllByRole('button', { name: /Nearest to seat 1$/ })).length).toBeGreaterThan(0)
  await user.click(screen.getByRole('combobox', { name: 'Borders' }))
  await user.click(await screen.findByRole('option', { name: 'No borders' }))
  expect(screen.queryByRole('button', { name: /Nearest to/ })).toBeNull()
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

it('starts an empty map from the information about a board layout', async () => {
  const { user } = renderAt('/boards/4-hyperlanes')
  expect(await screen.findByRole('heading', { name: 'Board layout: 4 players, with hyperlanes' })).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Continue your map' })).toBeNull()
  await user.click(screen.getByRole('link', { name: 'Start a map on this board layout' }))
  await screen.findByRole('heading', { name: 'Map builder' })
  expect(screen.getByTestId('where').textContent).toContain('83A')
})

it('has one link in the site bar for board layouts and the map builder', async () => {
  const { user } = renderAt('/')
  expect(screen.queryByRole('link', { name: 'Boards' })).toBeNull()
  await user.click(await screen.findByRole('link', { name: 'Map builder' }))
  expect(await screen.findByRole('heading', { name: 'Board layouts' })).toBeTruthy()
})
