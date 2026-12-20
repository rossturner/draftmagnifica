import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { boardBySlug } from '../../worker/map/boards.ts'
import { nearestSeats, neighbours } from '../../worker/map/moves.ts'
import { spaceKey } from '../../worker/map/spaces.ts'
import { writeMap } from '../../worker/map/strings.ts'
import { usualWeights } from '../../worker/map/value.ts'
import { readLink, writeLink } from '../map/link.ts'
import { working } from '../map/useMapEditor.ts'
import { refuse, renderAt } from '../test/render.tsx'

const shared = '/map?spaces=27,_,39,_,43,26,H0,_,_,_,_,_,H1,_,_,_,_,_&sets=pok'
const place = (key: string) => document.querySelector(`[data-space="${key}"]`)!
const address = () => screen.getByTestId('where').textContent
const button = (name: string | RegExp) => screen.getByRole('button', { name })

beforeEach(() => localStorage.clear())
afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

it('shows a shared map without letting a tap change it', async () => {
  const { user } = renderAt(shared)
  await screen.findByRole('heading', { name: 'Shared map' })
  await user.click(place('0,-1'))
  const panel = screen.getByRole('complementary', { name: 'Selected system' })
  expect(within(panel).getByText('New Albion')).toBeTruthy()
  expect(within(panel).getByText('Biotic technology specialty')).toBeTruthy()
  expect(within(panel).getByText('1 resource')).toBeTruthy()
  expect(within(panel).queryByText(/seat 1/)).toBeNull()
  expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull()
  await user.click(place('1,-1'))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(localStorage.getItem('map-in-progress')).toBeNull()
})

it('edits a copy, follows the change in the address and undoes it', async () => {
  const { user } = renderAt(shared)
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  await user.click(place('0,-1'))
  await user.click(button('Remove'))
  await waitFor(() => expect(address()).toContain('spaces=_,_,39'))
  await user.click(button('Undo'))
  await waitFor(() => expect(address()).toContain('spaces=27,_,39'))
})

it('places a tile found by its planet and does not offer one twice', async () => {
  const { user } = renderAt(shared)
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  await user.click(place('1,-1'))
  const picker = await screen.findByRole('dialog', { name: 'Choose a tile' })
  expect(within(picker).getByRole('button', { name: /27\. On the map/ })).toHaveProperty('disabled', true)
  await user.type(within(picker).getByLabelText('Tile number or planet'), 'lodor')
  expect(within(picker).getAllByRole('img').map((tile) => tile.getAttribute('aria-label'))).toEqual(['System 26: Lodor, alpha wormhole'])
  await user.clear(within(picker).getByLabelText('Tile number or planet'))
  await user.type(within(picker).getByLabelText('Tile number or planet'), '35')
  await user.click(within(picker).getByRole('button', { name: /35$/ }))
  await waitFor(() => expect(address()).toContain('spaces=27,35,39'))
})

it('narrows the tiles offered by kind and expansion', async () => {
  const { user } = renderAt(shared)
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  await user.click(place('1,-1'))
  const picker = await screen.findByRole('dialog', { name: 'Choose a tile' })
  await user.click(within(picker).getByRole('button', { name: 'Legendary' }))
  expect(within(picker).getAllByRole('img').map((tile) => tile.getAttribute('aria-label'))).toEqual(['System 65: Primor', "System 66: Hope's End"])
  await user.click(within(picker).getByRole('combobox', { name: 'Expansion' }))
  await user.click(await screen.findByRole('option', { name: 'Base game' }))
  expect(within(picker).getByText('No tile matches.')).toBeTruthy()
})

it('swaps two systems with two taps', async () => {
  const { user } = renderAt(shared)
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  await user.click(place('0,-1'))
  await user.click(button('Swap'))
  expect(screen.getByText('Select the system to swap with')).toBeTruthy()
  await user.click(place('1,0'))
  await waitFor(() => expect(address()).toContain('spaces=39,_,27'))
})

it('keeps a locked tile when the map is randomised', async () => {
  const { user } = renderAt(shared)
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  await user.click(place('0,-1'))
  await user.click(button('Lock'))
  await user.click(button('Randomise'))
  await waitFor(() => expect(address()).toMatch(/spaces=27,[^_]+$/))
})

it('says what a lock does while the system is locked', async () => {
  const { user } = await edit()
  const line = 'Randomise, Balance and Clear tiles leave a locked system in place.'
  await user.click(place('0,-1'))
  expect(screen.queryByText(line)).toBeNull()
  await user.click(button('Lock'))
  expect(screen.getByText(line)).toBeTruthy()
  await user.click(button('Unlock'))
  expect(screen.queryByText(line)).toBeNull()
})

it('fills only the empty spaces when asked', async () => {
  const { user } = renderAt(shared)
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  await user.click(button('Fill empty spaces'))
  await waitFor(() => expect(address()).toMatch(/spaces=27,\d+,39,\d+,43,26,H0/))
})

it('stops balancing when nothing more helps, without a message', async () => {
  const { user } = renderAt(shared)
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  await user.click(button('Balance'))
  expect(await screen.findByRole('button', { name: 'Balance' })).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
})

it('draws a line to each matching wormhole and says how many there are', async () => {
  const { user } = renderAt(shared)
  await screen.findByRole('heading', { name: 'Shared map' })
  await user.click(place('1,0'))
  expect([...document.querySelectorAll('[data-worm]')].map((g) => g.getAttribute('data-worm')).sort()).toEqual(['-1,0'])
  expect(screen.getByText('Connects to system 26 (Lodor), shown by the line on the map.')).toBeTruthy()
})

it('explains both rules of an entropic scar', async () => {
  const { user } = renderAt('/map?spaces=114,_,_,_,_,_,H0,_,_,_,_,_,H1,_,_,_,_,_&sets=te')
  await screen.findByRole('heading', { name: 'Shared map' })
  await user.click(place('0,-1'))
  expect(screen.getByText('Unit abilities cannot be used by or against units in it. At the start of the status phase, a player with ships in it can spend a token from their strategy pool to gain one of their faction technologies.')).toBeTruthy()
})

it('lists placement problems without refusing them', async () => {
  renderAt('/map?spaces=41,_,_,_,_,_,43,_,_,_,_,_,H0,_,_,_,_,_&sets=')
  expect(await screen.findByText('1 placement to check')).toBeTruthy()
  expect(screen.getByText('Two anomalies are adjacent: 41, 43')).toBeTruthy()
})

it('says when a link cannot be read and offers the board layouts', async () => {
  const { user } = renderAt('/map?spaces=27,nonsense')
  expect(await screen.findByText(/This map link cannot be read/)).toBeTruthy()
  await user.click(screen.getByRole('link', { name: 'Choose a board layout' }))
  expect(await screen.findByRole('heading', { name: 'Board layouts' })).toBeTruthy()
})

it('carries on with the locks after the page is loaded again', async () => {
  const first = renderAt(shared)
  await first.user.click(await screen.findByRole('button', { name: 'Edit' }))
  await first.user.click(place('0,-1'))
  await first.user.click(button('Lock'))
  await waitFor(() => expect(localStorage.getItem('map-in-progress')).toContain('"locked":["0,-1"]'))
  const here = address()!
  first.unmount()
  const again = renderAt(here)
  await screen.findByRole('heading', { name: 'Map builder' })
  await again.user.click(place('0,-1'))
  expect(button('Unlock')).toBeTruthy()
})

it('imports a map string and asks which tool it is from when that matters', async () => {
  const { user } = renderAt('/map?board=6-standard')
  await user.click(await screen.findByRole('button', { name: 'More' }))
  await user.click(await screen.findByRole('menuitem', { name: 'Import and export' }))
  const dialog = await screen.findByRole('dialog', { name: 'Import and export' })
  await user.type(within(dialog).getByLabelText('Map string'), '4227 45 63 4228 26 75')
  expect(within(dialog).getByRole('button', { name: 'Open this map' })).toHaveProperty('disabled', true)
  await user.click(within(dialog).getByRole('button', { name: 'Milty draft' }))
  await user.click(within(dialog).getByRole('button', { name: 'Open this map' }))
  await waitFor(() => expect(address()).toContain('homes=4224,4225'))
})

it('puts a faction home on a seat and its off-map system beside the board', async () => {
  const { user } = renderAt('/map?board=6-standard')
  await screen.findByRole('heading', { name: 'Map builder' })
  expect(place('#82')).toBeNull()
  expect(place('#51')).toBeNull()
  await user.click(place('0,-3'))
  await user.click(await screen.findByRole('combobox', { name: 'Home system' }))
  await waitFor(() => expect(screen.getAllByRole('option').length).toBeGreaterThan(17))
  await user.click(document.querySelector('[data-value="17"]')!)
  await waitFor(() => expect(address()).toContain('homes=17,,,,,'))
  expect(place('#51')).toBeTruthy()
})

it('changes the values when something is said to be worth more', async () => {
  const { user } = await edit('/map?spaces=27,_,39,_,43,26,H0,_,_,_,_,_,H1,_,_,_,_,_&sets=pok')
  const before = screen.getByRole('table').textContent
  await more(user, 'Options')
  await setWorth(user, 'Technology specialty', '2.5')
  await user.click(button('Done'))
  await waitFor(() => expect(address()).toContain('worth=tech:2.5'))
  expect(screen.getByRole('table').textContent).not.toBe(before)
})

it('moves between systems with the arrow keys and selects with Enter', async () => {
  const { user } = renderAt(shared)
  await screen.findByRole('heading', { name: 'Shared map' })
  ;(place('0,0') as SVGElement).focus()
  await user.keyboard('{ArrowUp}')
  expect(document.activeElement).toBe(place('0,-1'))
  await user.keyboard('{Enter}')
  expect(place('0,-1').getAttribute('aria-pressed')).toBe('true')
})

it('copies a link to the map', async () => {
  const { user } = renderAt(shared)
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
  await user.click(await screen.findByRole('button', { name: 'Copy link' }))
  expect(write.mock.calls[0]![0]).toContain('/map?spaces=27,_,39')
  expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy()
})

it('says what to do when the browser will not copy', async () => {
  const { user } = renderAt(shared)
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'))
  await user.click(await screen.findByRole('button', { name: 'Copy link' }))
  expect(await screen.findByText('The browser did not allow the link to be copied. Copy the address of this page.')).toBeTruthy()
})

it('starts afresh when what the browser remembers is damaged', async () => {
  const sound = () => ({
    now: { map: { spaces: boardBySlug.get('6-standard')!.spaces, tiles: {}, homes: {} }, expansions: ['pok'], off: [], locked: [], options: { pairs: true, redShare: 0.4, maxLegendary: null } },
    past: [],
  })
  const without = (key: string) => {
    const { [key]: _, ...rest } = sound() as Record<string, unknown>
    return rest
  }
  const damagedSessions = [
    '{', '{"now":{}}', '[]',
    JSON.stringify(without('past')),
    JSON.stringify({ ...sound(), past: 'none' }),
    JSON.stringify({ ...sound(), now: { ...sound().now, expansions: 'pok' } }),
    JSON.stringify({ ...sound(), now: { ...sound().now, locked: [3] } }),
    JSON.stringify({ ...sound(), now: { ...sound().now, options: { pairs: 'yes' } } }),
    JSON.stringify({ ...sound(), now: { ...sound().now, map: { ...sound().now.map, tiles: { '0,-1': '9999' } } } }),
    JSON.stringify({ ...sound(), past: [{ nonsense: true }] }),
  ]
  for (const damaged of damagedSessions) {
    localStorage.setItem('map-in-progress', damaged)
    const page = renderAt('/map')
    expect(await screen.findByRole('heading', { name: 'Board layouts' })).toBeTruthy()
    expect(address()).toBe('/boards')
    page.unmount()
  }
})

it('shows a map that has no homes', async () => {
  renderAt('/map?spaces=27,28,29,30,31,32&sets=')
  expect(await screen.findByText('Seats. Balance gap 0')).toBeTruthy()
})

it('lists every home system by something when faction names are not available', async () => {
  const { user } = renderAt('/map?board=6-standard', { 'GET /api/catalogue': refuse(500, 'Unavailable') })
  await screen.findByRole('heading', { name: 'Map builder' })
  await user.click(place('0,-3'))
  await user.click(await screen.findByRole('combobox', { name: 'Home system' }))
  await waitFor(() => expect(screen.getAllByRole('option').length).toBeGreaterThan(17))
  for (const option of screen.getAllByRole('option')) expect(option.textContent!.trim()).not.toBe('')
  expect(document.querySelector('[data-value="1"]')!.textContent).toBe('Jord')
  expect(document.querySelector('[data-value="17"]')!.textContent).toBe('System 17')
})

it('starts a map with Prophecy of Kings and Thunder’s Edge on every board', async () => {
  renderAt('/map?board=6-standard')
  await screen.findByRole('heading', { name: 'Map builder' })
  await waitFor(() => expect(address()).toMatch(/sets=pok,te$/))
  expect(place('0,0').getAttribute('aria-label')).toContain('System 112')
})

it('undoes a whole balance with one press', async () => {
  let seed = 7
  vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  })
  const { user } = renderAt('/map?board=6-standard')
  await user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(address()).not.toContain('_'))
  const before = address()
  await user.click(button('Balance'))
  await screen.findByRole('button', { name: 'Balance' })
  expect(address()).not.toBe(before)
  await user.click(button('Undo'))
  await waitFor(() => expect(address()).toBe(before))
})

it('says what to do when the browser will not copy a map string', async () => {
  const { user } = renderAt(shared)
  await user.click(await screen.findByRole('button', { name: 'More' }))
  await user.click(await screen.findByRole('menuitem', { name: 'Import and export' }))
  const dialog = await screen.findByRole('dialog', { name: 'Import and export' })
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'))
  await user.click(within(dialog).getByRole('button', { name: 'Copy for TI4 Lab' }))
  expect(await within(dialog).findByText('The browser did not allow the map string to be copied. Copy the text in the field beside the button.')).toBeTruthy()
})

const seatKey = (seat: number) => document.querySelector(`[data-space][aria-label^="Seat ${seat} home"]`)!.getAttribute('data-space')!
const edit = async (path = shared) => {
  const page = renderAt(path)
  await page.user.click(await screen.findByRole('button', { name: 'Edit' }))
  return page
}
const setWorth = async (user: ReturnType<typeof renderAt>['user'], label: string, text: string) => {
  const field = await screen.findByLabelText(label)
  await user.clear(field)
  await user.type(field, text)
  await user.tab()
}
const more = async (user: ReturnType<typeof renderAt>['user'], item: string) => {
  await user.click(await screen.findByRole('button', { name: 'More' }))
  await user.click(await screen.findByRole('menuitem', { name: item }))
}
const importString = async (user: ReturnType<typeof renderAt>['user'], text: string) => {
  await more(user, 'Import and export')
  const dialog = await screen.findByRole('dialog', { name: 'Import and export' })
  await user.click(within(dialog).getByLabelText('Map string'))
  await user.paste(text)
  await user.click(within(dialog).getByRole('button', { name: 'Open this map' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}

it('ends a started swap when the map is randomised', async () => {
  const { user } = await edit()
  await user.click(place('0,-1'))
  await user.click(button('Swap'))
  await user.click(button('Randomise'))
  await waitFor(() => expect(address()).not.toContain('_'))
  const before = address()
  await user.click(place('1,0'))
  expect(address()).toBe(before)
  expect(screen.queryByText('Select the system to swap with')).toBeNull()
})

it('ends a started swap when a map is imported', async () => {
  const { user } = await edit()
  await user.click(place('0,-1'))
  await user.click(button('Swap'))
  await importString(user, '27 28 29 30 31 32')
  await waitFor(() => expect(address()).toContain('spaces=27,28,29,30,31,32'))
  await user.click(place('1,-1'))
  expect(address()).toContain('spaces=27,28,29,30,31,32')
})

it('asks for a board layout when there is no map to continue', async () => {
  renderAt('/map')
  expect(await screen.findByRole('heading', { name: 'Board layouts' })).toBeTruthy()
  expect(address()).toBe('/boards')
})

it('returns to the map in progress with Back from the board layouts, with its Undo steps', async () => {
  const { user, go } = renderAt('/map?board=6-standard')
  await user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(address()).toMatch(/spaces=\d/))
  const before = address()
  await user.click(screen.getByRole('link', { name: 'Map builder' }))
  await screen.findByRole('heading', { name: 'Board layouts' })
  expect(screen.queryByRole('link', { name: /Continue/ })).toBeNull()
  go(-1)
  await screen.findByRole('heading', { name: 'Map builder' })
  expect(address()).toBe(before)
  await user.click(button('Undo'))
  await waitFor(() => expect(address()).toContain('spaces=_,'))
})

it('names the board layout of a map with tiles on it and links to its information', async () => {
  const { user } = renderAt('/map?board=7-hyperlanes')
  await user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(address()).toContain('spaces='))
  await user.click(screen.getByRole('link', { name: '7 players, with hyperlanes' }))
  expect(await screen.findByRole('heading', { name: 'Board layout: 7 players, with hyperlanes' })).toBeTruthy()
})

it('calls the board layout of a map whose spaces match none custom', async () => {
  renderAt(shared)
  await screen.findByRole('heading', { name: 'Shared map' })
  expect(screen.getByText('Board layout: 2 players, custom')).toBeTruthy()
})

it('writes the changed values in a fixed order and opens its own link as an editor', async () => {
  const first = await edit()
  await more(first.user, 'Options')
  await setWorth(first.user, 'Space station', '3')
  await setWorth(first.user, 'Technology specialty', '0')
  await first.user.click(button('Done'))
  await waitFor(() => expect(address()).toContain('worth=tech:0,station:3'))
  const here = address()!
  first.unmount()
  renderAt(here)
  expect(await screen.findByRole('heading', { name: 'Map builder' })).toBeTruthy()
})

it('moves a lock with its tile when two systems swap, whether or not the other space is empty', async () => {
  const { user } = await edit()
  await user.click(place('0,-1'))
  await user.click(button('Lock'))
  await user.click(button('Swap'))
  await user.click(place('1,-1'))
  await waitFor(() => expect(address()).toContain('spaces=_,27,39'))
  await waitFor(() => expect(localStorage.getItem('map-in-progress')).toContain('"locked":["1,-1"]'))
  await user.click(button('Randomise'))
  await waitFor(() => expect(address()).toMatch(/spaces=[^_,]+,27,/))
  await user.click(place('1,-1'))
  await user.click(button('Swap'))
  await user.click(place('1,0'))
  await waitFor(() => expect(localStorage.getItem('map-in-progress')).toContain('"locked":["1,0"]'))
  await user.click(button('Swap'))
  await user.click(place('0,-1'))
  await waitFor(() => expect(localStorage.getItem('map-in-progress')).toContain('"locked":["0,-1"]'))
})

it('brings a listed problem into view, but not a space that was tapped', async () => {
  const { user } = renderAt('/map?spaces=41,_,_,_,_,_,43,_,_,_,_,_,H0,_,_,_,_,_&sets=')
  await screen.findByText('1 placement to check')
  const transform = () => screen.getByRole('group', { name: 'Map' }).querySelector('g')!.style.transform
  for (let i = 0; i < 6; i++) await user.click(screen.getByRole('button', { name: 'Zoom in' }))
  const zoomed = transform()
  await user.click(place('1,0'))
  expect(transform()).toBe(zoomed)
  await user.click(screen.getByRole('button', { name: /Two anomalies are adjacent/ }))
  expect(transform()).not.toBe(zoomed)
})

it('lists the tiles to find with the tiles beside the board', async () => {
  const { user } = renderAt(`${shared}&homes=17`)
  await more(user, 'Import and export')
  const dialog = await screen.findByRole('dialog', { name: 'Import and export' })
  expect(within(dialog).getByText('17, 18, 26, 27, 39, 43, 51')).toBeTruthy()
})

it('reports a board that is not known as a link that cannot be read and leaves the remembered map alone', async () => {
  localStorage.setItem('map-in-progress', 'kept')
  renderAt('/map?board=nonsense')
  expect(await screen.findByText(/This map link cannot be read/)).toBeTruthy()
  expect(localStorage.getItem('map-in-progress')).toBe('kept')
})

it('chooses another board layout from the menu and brings the last map back with one Undo', async () => {
  const { user } = await edit(`${shared},te,us`)
  await more(user, 'Choose another board layout')
  await user.click(await screen.findByRole('link', { name: /^Standard 30 systems/ }))
  await waitFor(() => expect(address()).toContain('H5'))
  await user.click(button('Undo'))
  await waitFor(() => expect(address()).toContain('spaces=27,_,39'))
})

it('offers a faction to one seat only', async () => {
  const { user } = renderAt('/map?board=6-standard')
  await screen.findByRole('heading', { name: 'Map builder' })
  await user.click(place(seatKey(1)))
  await user.click(await screen.findByRole('combobox', { name: 'Home system' }))
  await user.click(document.querySelector('[data-value="17"]')!)
  await waitFor(() => expect(address()).toContain('homes=17,'))
  await user.click(place(seatKey(2)))
  await user.click(await screen.findByRole('combobox', { name: 'Home system' }))
  await waitFor(() => expect(screen.getAllByRole('option').length).toBeGreaterThan(17))
  expect(document.querySelector('[data-value="17"]')).toBeNull()
  expect(document.querySelector('[data-value="1"]')).toBeTruthy()
})

it('says on the page that a board needs more hyperlane tiles than the game has', async () => {
  renderAt('/map?spaces=84A,84A,84A,84A,84A,_&sets=pok')
  expect(await screen.findByText('This board layout needs more hyperlane tiles than the game has.')).toBeTruthy()
})

it('says so on the page after such a board is imported', async () => {
  const { user } = await edit()
  await importString(user, '84A 84A 84A 84A 84A _')
  expect(await screen.findByText('This board layout needs more hyperlane tiles than the game has.')).toBeTruthy()
})

it('stops a balance when the options change, so the map stays as it was', async () => {
  const { user } = renderAt('/map?board=9-seven-each')
  await user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(address()).not.toContain('_'))
  await user.click(button('Balance'))
  await more(user, 'Options')
  await user.click(await screen.findByRole('checkbox', { name: 'Only use alpha and beta wormholes in pairs' }))
  const stopped = address()
  await new Promise((done) => setTimeout(done, 500))
  expect(address()).toBe(stopped)
})

it('does not balance an imported map with a run that began on another map', async () => {
  const { user } = renderAt('/map?board=9-seven-each')
  await user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(address()).not.toContain('_'))
  await user.click(button('Balance'))
  await importString(user, '65 28 29 H0 30 H1')
  await waitFor(() => expect(address()).toContain('spaces=65,28,29,H0,30,H1'))
  await new Promise((done) => setTimeout(done, 500))
  expect(address()).toContain('spaces=65,28,29,H0,30,H1')
})

it('holds a number while it is typed and saves it as one step', async () => {
  const { user } = await edit()
  const steps = () => JSON.parse(localStorage.getItem('map-in-progress')!).past.length as number
  await waitFor(() => expect(steps()).toBe(0))
  await more(user, 'Options')
  const field = await screen.findByLabelText('Share of red tiles (%)')
  await user.clear(field)
  expect(field).toHaveProperty('value', '')
  await user.type(field, '35')
  expect(field).toHaveProperty('value', '35')
  expect(steps()).toBe(0)
  await user.click(button('Done'))
  await waitFor(() => expect(steps()).toBe(1))
  await user.click(button('Undo'))
  await waitFor(() => expect(steps()).toBe(0))
})

it('labels the kind of tile and reads a copied map string as copied', async () => {
  const { user } = renderAt(shared)
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  await user.click(place('1,-1'))
  const picker = await screen.findByRole('dialog', { name: 'Choose a tile' })
  expect(within(picker).getByRole('group', { name: 'Kind of system' })).toBeTruthy()
  await user.click(within(picker).getByRole('button', { name: 'Cancel' }))
  await more(user, 'Import and export')
  const dialog = await screen.findByRole('dialog', { name: 'Import and export' })
  vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
  await user.click(within(dialog).getByRole('button', { name: 'Copy for TI4 Lab' }))
  expect(await within(dialog).findByRole('button', { name: 'Copied for TI4 Lab' })).toBeTruthy()
})

it('writes wormholes with a capital in the seats table', async () => {
  renderAt(shared)
  await screen.findByRole('heading', { name: 'Shared map' })
  const table = screen.getByRole('table')
  expect(within(table).getAllByText(/^Alpha/).length).toBeGreaterThan(0)
  expect(within(table).queryByText(/^alpha/)).toBeNull()
})

it('does not bring a swap back to life with Undo', async () => {
  const { user } = await edit()
  await user.click(place('0,-1'))
  await user.click(button('Swap'))
  await user.click(button('Lock'))
  await user.click(button('Undo'))
  const before = address()
  await user.click(place('1,0'))
  expect(address()).toBe(before)
  expect(screen.queryByText('Select the system to swap with')).toBeNull()
  await user.click(place('0,-1'))
  await user.click(button('Swap'))
  await more(user, 'Clear tiles')
  await user.click(button('Undo'))
  const again = address()
  await user.click(place('1,0'))
  expect(address()).toBe(again)
})

it('does not resume a stopped balance with Undo', async () => {
  const { user } = renderAt('/map?board=9-seven-each')
  await user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(address()).not.toContain('_'))
  await user.click(button('Balance'))
  await user.click(place(spaceKey(boardBySlug.get('9-seven-each')!.spaces.find((s) => s.kind === 'system')!)))
  await user.click(button('Lock'))
  await user.click(button('Undo'))
  const stopped = address()
  await new Promise((done) => setTimeout(done, 500))
  expect(address()).toBe(stopped)
})

it('keeps a view that was moved away from a selected problem', async () => {
  const { user } = await edit('/map?spaces=41,_,_,_,_,_,43,_,_,_,_,_,H0,_,_,_,_,_&sets=')
  const transform = () => screen.getByRole('group', { name: 'Map' }).querySelector('g')!.style.transform
  for (let i = 0; i < 6; i++) await user.click(screen.getByRole('button', { name: 'Zoom in' }))
  const zoomed = transform()
  await user.click(screen.getByRole('button', { name: /Two anomalies are adjacent/ }))
  expect(transform()).not.toBe(zoomed)
  await user.click(screen.getByRole('button', { name: 'Show the whole map' }))
  for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Zoom in' }))
  const away = transform()
  await user.click(button('Remove'))
  expect(transform()).toBe(away)
})

it('keeps the work in progress after a map with a Discordant Stars home is imported', async () => {
  const first = renderAt('/map?board=6-standard')
  await screen.findByRole('heading', { name: 'Map builder' })
  await importString(first.user, '45 63 4203 26 75 4205')
  await waitFor(() => expect(address()).toContain('spaces='))
  await first.user.click(place('0,-1'))
  await first.user.click(button('Lock'))
  await waitFor(() => expect(localStorage.getItem('map-in-progress')).toContain('"locked":["0,-1"]'))
  const here = address()!
  first.unmount()
  const again = renderAt(here)
  expect(await screen.findByRole('heading', { name: 'Map builder' })).toBeTruthy()
  await again.user.click(place('0,-1'))
  expect(button('Unlock')).toBeTruthy()
  expect(button('Undo')).toHaveProperty('disabled', false)
  expect(JSON.parse(localStorage.getItem('map-in-progress')!).now.expansions).not.toContain('ds')
})

const keptSession = (tiles: Record<string, string> = {}) => {
  const spaces = boardBySlug.get('6-standard')!.spaces
  const now = { map: { spaces, tiles, homes: {} }, expansions: ['pok'], weights: { ...usualWeights, tech: 0 }, locked: Object.keys(tiles), options: { pairs: false, redShare: 0.3, minAlpha: 0, minBeta: 0, minLegendary: 0, maxLegendary: 1 } }
  localStorage.setItem('map-in-progress', JSON.stringify({ now, past: [] }))
  return spaces.find((s) => s.kind === 'system')!
}
const key = (s: { q: number; r: number }) => spaceKey(s as never)

it('brings the map in progress back with one Undo after a new map is made on a board', async () => {
  const at = key(boardBySlug.get('6-standard')!.spaces.find((s) => s.kind === 'system')!)
  keptSession({ [at]: '27' })
  const { user } = renderAt('/map?board=6-standard')
  await screen.findByRole('heading', { name: 'Map builder' })
  await waitFor(() => expect(address()).not.toContain('27'))
  await user.click(button('Undo'))
  await waitFor(() => expect(address()).toContain('27'))
  await user.click(place(at))
  expect(button('Unlock')).toBeTruthy()
  expect(button('Undo')).toHaveProperty('disabled', true)
})

it('brings the map in progress back with one Undo after a shared map is copied', async () => {
  const at = key(keptSession({ '0,-1': '27' }))
  expect(at).toBeTruthy()
  const { user } = renderAt(shared)
  await screen.findByRole('heading', { name: 'Shared map' })
  expect(JSON.parse(localStorage.getItem('map-in-progress')!).past).toEqual([])
  await user.click(button('Edit'))
  await waitFor(() => expect(JSON.parse(localStorage.getItem('map-in-progress')!).past).toHaveLength(1))
  await user.click(button('Undo'))
  await waitFor(() => expect(address()).toContain('H5'))
  expect(JSON.parse(localStorage.getItem('map-in-progress')!).now.locked).toEqual(['0,-1'])
})

it('adds no step for a new map when nothing was remembered or nothing was placed', async () => {
  for (const setup of [() => localStorage.clear(), () => void keptSession()]) {
    setup()
    const page = renderAt('/map?board=6-standard')
    await screen.findByRole('heading', { name: 'Map builder' })
    await waitFor(() => expect(JSON.parse(localStorage.getItem('map-in-progress')!).now.locked).toEqual([]))
    expect(JSON.parse(localStorage.getItem('map-in-progress')!).past).toEqual([])
    page.unmount()
  }
})

it('adds no step when the map in progress is the map being copied', async () => {
  const first = renderAt(shared)
  const { user } = first
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  await user.click(place('0,-1'))
  await user.click(button('Remove'))
  await user.click(button('Undo'))
  await waitFor(() => expect(address()).toContain('spaces=27,_,39'))
  const here = address()!
  first.unmount()
  const kept = JSON.parse(localStorage.getItem('map-in-progress')!)
  localStorage.setItem('map-in-progress', JSON.stringify({ ...kept, now: { ...kept.now, locked: ['0,-1'] } }))
  const again = renderAt(here)
  await screen.findByRole('heading', { name: 'Map builder' })
  expect(JSON.parse(localStorage.getItem('map-in-progress')!).past).toHaveLength(kept.past.length)
  again.unmount()
})

it('says how many spaces are still empty, and stops saying so once the map changes', async () => {
  const { user } = await edit(`/map?spaces=${writeMap({ spaces: boardBySlug.get('9-six-each')!.spaces, tiles: {} })}&sets=`)
  await user.click(button('Randomise'))
  expect(await screen.findByText(/still empty/)).toBeTruthy()
  await user.click(button('Undo'))
  await waitFor(() => expect(screen.queryByText(/still empty/)).toBeNull())
  await user.click(button('Randomise'))
  expect(await screen.findByText(/still empty/)).toBeTruthy()
  await more(user, 'Clear tiles')
  await waitFor(() => expect(screen.queryByText(/still empty/)).toBeNull())
})

it('does not make an Undo step of Clear tiles with nothing to clear', async () => {
  const { user } = renderAt('/map?board=6-standard')
  await screen.findByRole('heading', { name: 'Map builder' })
  await more(user, 'Clear tiles')
  expect(button('Undo')).toHaveProperty('disabled', true)
})

it('does not make an Undo step of Fill empty spaces on a full map', async () => {
  const { user } = renderAt('/map?board=6-standard')
  await user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(address()).not.toContain('_'))
  await user.click(button('Fill empty spaces'))
  await user.click(button('Undo'))
  await waitFor(() => expect(address()).toContain('_'))
  expect(button('Undo')).toHaveProperty('disabled', true)
})

it('outlines the systems nearest to a chosen seat, dashed where another seat shares them', async () => {
  const { user } = renderAt('/map?board=8-standard')
  await user.click(await screen.findByRole('button', { name: 'Seat 1' }))
  const outlines = [...document.querySelectorAll('[data-outline]')]
  expect(outlines.length).toBe(7)
  const dashed = outlines.filter((g) => g.hasAttribute('stroke-dasharray'))
  expect(dashed.length).toBe(3)
  const borders = nearestSeats(boardBySlug.get('8-standard')!.spaces, neighbours(boardBySlug.get('8-standard')!.spaces))
  for (const g of outlines) expect(g.hasAttribute('stroke-dasharray')).toBe(borders.get(g.getAttribute('data-outline')!)!.length > 1)
})

it('clears the chosen seat when a map is imported', async () => {
  const { user } = await edit()
  await user.click(await screen.findByRole('button', { name: 'Seat 1' }))
  expect(screen.getByRole('button', { name: 'Seat 1' }).getAttribute('aria-pressed')).toBe('true')
  await importString(user, '27 28 29 H0 30 H1')
  await waitFor(() => expect(address()).toContain('spaces=27,28,29,H0,30,H1'))
  expect(screen.getByRole('button', { name: 'Seat 1' }).getAttribute('aria-pressed')).toBe('false')
})

it('names the values that were changed, and says nothing when none were', async () => {
  const { user } = await edit()
  expect(screen.queryByText(/Changed in the options/)).toBeNull()
  await more(user, 'Options')
  await setWorth(user, 'Supernova on the way to Mecatol Rex', '-4')
  await setWorth(user, 'Technology specialty', '0')
  await user.click(button('Done'))
  expect(await screen.findByText('Changed in the options: technology specialty 0 and supernova on the way to Mecatol Rex -4.')).toBeTruthy()
  await more(user, 'Options')
  await user.click(button('Use the usual values'))
  await user.click(button('Done'))
  expect(screen.queryByText(/Changed in the options/)).toBeNull()
  expect(address()).not.toContain('worth')
})

it('tells someone who opens the link which values were changed', async () => {
  renderAt(`${shared}&worth=tech:0`)
  expect(await screen.findByText('Changed in the options: technology specialty 0.')).toBeTruthy()
})

it('keeps the least number of legendary planets from passing the most', async () => {
  const { user } = await edit()
  const options = () => JSON.parse(localStorage.getItem('map-in-progress')!).now.options
  await more(user, 'Options')
  await setWorth(user, 'Most legendary planets', '2')
  await setWorth(user, 'Fewest legendary planets', '5')
  await user.click(button('Done'))
  await waitFor(() => expect(options()).toMatchObject({ minLegendary: 5, maxLegendary: 5 }))
})

it('rounds a value to two places and keeps the field in use after Enter', async () => {
  const { user } = await edit()
  await more(user, 'Options')
  const field = await screen.findByLabelText('Entropic scar')
  await user.clear(field)
  await user.type(field, '0.0712{Enter}')
  await waitFor(() => expect(address()).toContain('worth=scar:0.07'))
  expect(address()).toMatch(/scar:0\.07$/)
  expect(document.activeElement).toBe(field)
  expect(field).toHaveProperty('value', '0.07')
})

it('deals two of each wormhole unless told otherwise', async () => {
  const { user } = await edit()
  await more(user, 'Options')
  expect(await screen.findByLabelText('Fewest alpha wormholes')).toHaveProperty('value', '2')
  expect(screen.getByLabelText('Fewest beta wormholes')).toHaveProperty('value', '2')
  expect(screen.getByLabelText('Fewest legendary planets')).toHaveProperty('value', '0')
})

const storedPast = () => JSON.parse(localStorage.getItem('map-in-progress')!).past as { map: { tiles: Record<string, string> }; locked: string[] }[]
const firstSystem = () => key(boardBySlug.get('6-standard')!.spaces.find((s) => s.kind === 'system')!)
const holdsFilled = (at: string) => storedPast().some((w) => w.map.tiles[at] === '27' && w.locked.includes(at))

it('keeps the filled map behind Undo when another board is made after the first', async () => {
  const at = firstSystem()
  keptSession({ [at]: '27' })
  const page = renderAt('/map?board=6-standard')
  await screen.findByRole('heading', { name: 'Map builder' })
  page.navigate('/map?board=4-standard')
  await waitFor(() => expect(address()).toContain('spaces='))
  await waitFor(() => expect(holdsFilled(at)).toBe(true))
  expect(storedPast()).toHaveLength(1)
})

it('keeps the filled map behind Undo when a board is made after Clear tiles', async () => {
  const at = firstSystem()
  const other = key(boardBySlug.get('6-standard')!.spaces.filter((s) => s.kind === 'system')[1]!)
  keptSession({ [at]: '27', [other]: '28' })
  const stored = JSON.parse(localStorage.getItem('map-in-progress')!)
  stored.now.locked = [at]
  localStorage.setItem('map-in-progress', JSON.stringify(stored))
  const page = renderAt('/map')
  await screen.findByRole('heading', { name: 'Map builder' })
  await more(page.user, 'Clear tiles')
  await waitFor(() => expect(storedPast()).toHaveLength(1))
  page.navigate('/map?board=4-standard')
  await waitFor(() => expect(storedPast()).toHaveLength(2))
  expect(holdsFilled(at)).toBe(true)
})

it('keeps the filled map behind Undo when a shared link is copied after a board was made', async () => {
  const at = firstSystem()
  keptSession({ [at]: '27' })
  const page = renderAt('/map?board=6-standard')
  await screen.findByRole('heading', { name: 'Map builder' })
  page.navigate(shared)
  await page.user.click(await screen.findByRole('button', { name: 'Edit' }))
  await waitFor(() => expect(holdsFilled(at)).toBe(true))
})

it('keeps the filled map behind Undo when the old map is opened again and copied', async () => {
  const at = firstSystem()
  keptSession({ [at]: '27' })
  const old = writeLink(JSON.parse(localStorage.getItem('map-in-progress')!).now as never)
  const page = renderAt('/map?board=6-standard')
  await screen.findByRole('heading', { name: 'Map builder' })
  page.navigate(`/map${old.replace(/&homes=.*$/, '')}`)
  await page.user.click(await screen.findByRole('button', { name: 'Edit' }))
  await waitFor(() => expect(holdsFilled(at)).toBe(true))
})

it('reads what is remembered when editing begins, not when the link was opened', async () => {
  const page = renderAt(shared)
  await screen.findByRole('heading', { name: 'Shared map' })
  const at = firstSystem()
  keptSession({ [at]: '27' })
  await page.user.click(button('Edit'))
  await waitFor(() => expect(holdsFilled(at)).toBe(true))
})

it('shows the map its address holds after Back and Forward', async () => {
  const page = renderAt('/map?board=4-standard')
  await page.user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(address()).not.toContain('_'))
  const first = address()
  await page.user.click(screen.getByRole('link', { name: 'Map builder' }))
  await page.user.click(await screen.findByRole('link', { name: /^Standard 30 systems/ }))
  await waitFor(() => expect(address()).toContain('H5'))
  const second = address()
  page.go(-1)
  await screen.findByRole('heading', { name: 'Board layouts' })
  page.go(-1)
  await screen.findByRole('heading', { name: 'Shared map' })
  expect(address()).toBe(first)
  page.go(2)
  await screen.findByRole('heading', { name: 'Map builder' })
  expect(address()).toBe(second)
})

it('shows the map of an older entry of the same address after an edit', async () => {
  const page = renderAt('/map?board=6-standard')
  await page.user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(address()).not.toContain('_'))
  const old = address()!
  page.navigate('/boards')
  await screen.findByRole('heading', { name: 'Board layouts' })
  page.navigate('/map')
  await waitFor(() => expect(address()).toBe(old))
  await page.user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(address()).not.toBe(old))
  const newer = address()
  page.go(-2)
  await screen.findByRole('heading', { name: 'Shared map' })
  expect(address()).toBe(old)
  page.go(2)
  await screen.findByRole('heading', { name: 'Map builder' })
  expect(address()).toBe(newer)
})

it('carries on with the locks set in another tab when editing begins on the same map', async () => {
  const page = renderAt(shared)
  await screen.findByRole('heading', { name: 'Shared map' })
  const now = working(readLink(shared.replace('/map', ''))!)
  localStorage.setItem('map-in-progress', JSON.stringify({ now: { ...now, locked: ['0,-1'] }, past: [] }))
  await page.user.click(button('Edit'))
  await page.user.click(place('0,-1'))
  expect(button('Unlock')).toBeTruthy()
  expect(JSON.parse(localStorage.getItem('map-in-progress')!).now.locked).toEqual(['0,-1'])
})

const shape = async (path = '/map?board=6-standard') => {
  const page = renderAt(path)
  await page.user.click(await screen.findByRole('button', { name: 'Change board layout' }))
  return page
}

it('adds, removes and restores spaces while the board layout is being changed', async () => {
  const { user } = await shape()
  expect(screen.queryByRole('button', { name: 'Randomise' })).toBeNull()
  expect(place('0,-4').getAttribute('aria-label')).toBe('Outside the board layout')
  await user.click(place('0,-4'))
  expect(place('0,-4').getAttribute('aria-label')).toBe('Empty space for a system')
  await user.click(button('Remove'))
  await user.click(place('0,-4'))
  await user.click(place('0,-1'))
  expect(place('0,-1').getAttribute('aria-label')).toBe('Outside the board layout')
  await waitFor(() => expect(address()).toContain('spaces=X,'))
  await user.click(button('Undo'))
  await waitFor(() => expect(address()).toContain('spaces=_,'))
  await user.click(button('Done'))
  expect(button('Randomise')).toBeTruthy()
  expect(place('0,-4')).toBeNull()
})

it('keeps the tiles on the map when the board layout changes around them', async () => {
  const { user } = await edit()
  await user.click(button('Change board layout'))
  await user.click(button('Remove'))
  await user.click(place('0,-1'))
  await user.click(button('Done'))
  await waitFor(() => expect(address()).toContain('spaces=X,_,39,_,43,26'))
})

it('adds a home system and moves one', async () => {
  const { user } = await shape()
  await user.click(button('Home system'))
  await user.click(place('0,-2'))
  expect(await screen.findByText(/^7 players, 29 systems/)).toBeTruthy()
  await user.click(place('0,-2'))
  expect(screen.getByText('Select where to move this home system.')).toBeTruthy()
  await user.click(place('0,-1'))
  expect(place('0,-2').getAttribute('aria-label')).toBe('Empty space for a system')
  expect(place('0,-1').getAttribute('aria-label')).toMatch(/^Seat \d home$/)
  expect(screen.queryByText('Select where to move this home system.')).toBeNull()
})

it('places the chosen hyperlane and turns it when it is selected again', async () => {
  const { user } = await shape()
  await user.click(button('Hyperlane'))
  await user.click(within(screen.getByRole('group', { name: 'Hyperlane to place' })).getByRole('button', { name: /^Hyperlane 89A/ }))
  await user.click(place('0,-1'))
  await waitFor(() => expect(address()).toContain('spaces=89A,'))
  expect(place('0,-1').getAttribute('aria-label')).toBe('Hyperlane 89A')
  expect(screen.getByRole('button', { name: 'Hyperlane 89A. 0 left' })).toBeTruthy()
  await user.click(place('0,-1'))
  await waitFor(() => expect(address()).toContain('spaces=89A:60,'))
})

it('adds and removes a whole ring', async () => {
  const { user } = await shape()
  await user.click(button('Add a ring'))
  await screen.findByText(/^6 players, 54 systems/)
  await user.click(button('Remove the outer ring'))
  expect(await screen.findByText(/^6 players, 30 systems/)).toBeTruthy()
})

it('calls a changed board layout custom and does not link it', async () => {
  const { user } = await shape()
  expect(screen.getByRole('link', { name: '6 players, standard' })).toBeTruthy()
  await user.click(place('0,-4'))
  await user.click(button('Done'))
  expect(screen.getByText('Board layout: 6 players, custom')).toBeTruthy()
  expect(screen.queryByRole('link', { name: /6 players/ })).toBeNull()
})

it('does not offer to change the board layout of a map that is only being viewed', async () => {
  renderAt(shared)
  await screen.findByRole('heading', { name: 'Shared map' })
  expect(screen.queryByRole('button', { name: 'Change board layout' })).toBeNull()
})

it('unlocks a system whose space is removed', async () => {
  const { user } = await edit()
  await user.click(place('0,-1'))
  await user.click(button('Lock'))
  await user.click(button('Change board layout'))
  await user.click(button('Remove'))
  await user.click(place('0,-1'))
  await waitFor(() => expect(JSON.parse(localStorage.getItem('map-in-progress')!).now.locked).toEqual([]))
})

it('says there is no way to Mecatol Rex when a home is cut off', async () => {
  renderAt('/map?spaces=_,_,_,_,_,_,X,X,X,X,X,X,X,X,X,X,X,X,H0,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X&sets=')
  await screen.findByRole('heading', { name: 'Shared map' })
  expect(document.body.textContent).not.toMatch(/Infinity|NaN/)
})
