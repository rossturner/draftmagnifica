import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { boardBySlug } from '../../worker/map/boards.ts'
import { nearestSeats, neighbours } from '../../worker/map/moves.ts'
import { spaceKey } from '../../worker/map/spaces.ts'
import { writeMap } from '../../worker/map/strings.ts'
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
  await user.click(await screen.findByRole('button', { name: 'Edit a copy' }))
  await user.click(place('0,-1'))
  await user.click(button('Remove'))
  await waitFor(() => expect(address()).toContain('spaces=_,_,39'))
  await user.click(button('Undo'))
  await waitFor(() => expect(address()).toContain('spaces=27,_,39'))
})

it('places a tile found by its planet and does not offer one twice', async () => {
  const { user } = renderAt(shared)
  await user.click(await screen.findByRole('button', { name: 'Edit a copy' }))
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
  await user.click(await screen.findByRole('button', { name: 'Edit a copy' }))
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
  await user.click(await screen.findByRole('button', { name: 'Edit a copy' }))
  await user.click(place('0,-1'))
  await user.click(button('Swap'))
  expect(screen.getByText('Select the system to swap with')).toBeTruthy()
  await user.click(place('1,0'))
  await waitFor(() => expect(address()).toContain('spaces=39,_,27'))
})

it('keeps a locked tile when the map is randomised', async () => {
  const { user } = renderAt(shared)
  await user.click(await screen.findByRole('button', { name: 'Edit a copy' }))
  await user.click(place('0,-1'))
  await user.click(button('Lock'))
  await user.click(button('Randomise'))
  await waitFor(() => expect(address()).toMatch(/spaces=27,[^_]+$/))
})

it('fills only the empty spaces when asked', async () => {
  const { user } = renderAt(shared)
  await user.click(await screen.findByRole('button', { name: 'Edit a copy' }))
  await user.click(button('Fill empty spaces'))
  await waitFor(() => expect(address()).toMatch(/spaces=27,\d+,39,\d+,43,26,H0/))
})

it('stops balancing when nothing more helps, without a message', async () => {
  const { user } = renderAt(shared)
  await user.click(await screen.findByRole('button', { name: 'Edit a copy' }))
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

it('says when a link cannot be read and offers a new map', async () => {
  const { user } = renderAt('/map?spaces=27,nonsense')
  expect(await screen.findByText(/This map link cannot be read/)).toBeTruthy()
  await user.click(button('Start again'))
  expect(await screen.findByRole('heading', { name: 'Map builder' })).toBeTruthy()
})

it('carries on with the locks after the page is loaded again', async () => {
  const first = renderAt(shared)
  await first.user.click(await screen.findByRole('button', { name: 'Edit a copy' }))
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

it('changes the values when an ingredient is switched off', async () => {
  const { user } = renderAt('/map?board=6-standard')
  await user.click(await screen.findByRole('button', { name: 'More' }))
  await user.click(await screen.findByRole('menuitem', { name: 'Options' }))
  await user.click(await screen.findByRole('checkbox', { name: 'Technology specialties' }))
  await user.click(button('Done'))
  await waitFor(() => expect(address()).toContain('off=tech'))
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
    expect(await screen.findByRole('heading', { name: 'Map builder' })).toBeTruthy()
    await waitFor(() => expect(address()).toContain('H5'))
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

it('opens a board that needs Thunder’s Edge with Thunder’s Edge chosen', async () => {
  renderAt('/map?board=9-six-each')
  await screen.findByRole('heading', { name: 'Map builder' })
  await waitFor(() => expect(address()).toContain('sets=pok,te'))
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
  await page.user.click(await screen.findByRole('button', { name: 'Edit a copy' }))
  return page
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

it('keeps the address holding the map while editing, also after the site bar is used', async () => {
  const { user } = renderAt('/map')
  await user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(address()).toMatch(/spaces=\d/))
  await user.click(screen.getByRole('link', { name: 'Map builder' }))
  await waitFor(() => expect(address()).toContain('spaces='))
})

it('writes the switched off ingredients in a fixed order and opens its own link as an editor', async () => {
  const first = await edit()
  await more(first.user, 'Options')
  await first.user.click(await screen.findByRole('checkbox', { name: 'Legendary planets' }))
  await first.user.click(screen.getByRole('checkbox', { name: 'Technology specialties' }))
  await first.user.click(button('Done'))
  await waitFor(() => expect(address()).toContain('off=tech,legendary'))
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
  const { user } = renderAt('/map?board=nonsense')
  expect(await screen.findByText(/This map link cannot be read/)).toBeTruthy()
  expect(localStorage.getItem('map-in-progress')).toBe('kept')
  await user.click(button('Start again'))
  expect(await screen.findByRole('heading', { name: 'Map builder' })).toBeTruthy()
})

it('starts a new standard map with Start again, in one step for Undo', async () => {
  const { user } = await edit('/map?spaces=27,_,39,_,43,26,H0,_,_,_,_,_,H1,_,_,_,_,_&sets=pok,te,us')
  await more(user, 'Start again')
  await waitFor(() => expect(address()).toContain('H5'))
  expect(address()).not.toContain('27')
  expect(address()).toContain('sets=pok')
  expect(address()).not.toContain('sets=pok,')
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
  expect(await screen.findByText('This board needs more hyperlane tiles than the game has.')).toBeTruthy()
})

it('says so on the page after such a board is imported', async () => {
  const { user } = await edit()
  await importString(user, '84A 84A 84A 84A 84A _')
  expect(await screen.findByText('This board needs more hyperlane tiles than the game has.')).toBeTruthy()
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
  await user.click(await screen.findByRole('button', { name: 'Edit a copy' }))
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
  const now = { map: { spaces, tiles, homes: {} }, expansions: ['pok'], off: ['tech'], locked: Object.keys(tiles), options: { pairs: false, redShare: 0.3, maxLegendary: 1 } }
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
  await user.click(button('Edit a copy'))
  await waitFor(() => expect(JSON.parse(localStorage.getItem('map-in-progress')!).past).toHaveLength(1))
  await user.click(button('Undo'))
  await waitFor(() => expect(address()).toContain('H5'))
  expect(JSON.parse(localStorage.getItem('map-in-progress')!).now.locked).toEqual(['0,-1'])
})

it('brings the map in progress back with one Undo after Start again on a link that cannot be read', async () => {
  keptSession({ '0,-1': '27' })
  const { user } = renderAt('/map?spaces=nonsense')
  await user.click(await screen.findByRole('button', { name: 'Start again' }))
  await screen.findByRole('heading', { name: 'Map builder' })
  await waitFor(() => expect(JSON.parse(localStorage.getItem('map-in-progress')!).past).toHaveLength(1))
  await user.click(button('Undo'))
  await waitFor(() => expect(JSON.parse(localStorage.getItem('map-in-progress')!).now.locked).toEqual(['0,-1']))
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
  await user.click(await screen.findByRole('button', { name: 'Edit a copy' }))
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

it('names what is not counted in the seat values, and says nothing when everything is', async () => {
  const { user } = await edit()
  expect(screen.queryByText(/not counted/)).toBeNull()
  await more(user, 'Options')
  await user.click(await screen.findByRole('checkbox', { name: 'Legendary planets' }))
  await user.click(screen.getByRole('checkbox', { name: 'Technology specialties' }))
  await user.click(button('Done'))
  expect(await screen.findByText('Switched off in the options, so not counted in the values: technology specialties and legendary planets.')).toBeTruthy()
})

it('tells someone who opens the link what is not counted', async () => {
  renderAt(`${shared}&off=tech`)
  expect(await screen.findByText('Switched off in the options, so not counted in the values: technology specialties.')).toBeTruthy()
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

it('keeps the filled map behind Undo when a board is made after Start again', async () => {
  const at = firstSystem()
  keptSession({ [at]: '27' })
  const page = renderAt('/map')
  await screen.findByRole('heading', { name: 'Map builder' })
  await more(page.user, 'Start again')
  await waitFor(() => expect(address()).toContain('H5'))
  page.navigate('/map?board=4-standard')
  await waitFor(() => expect(address()).not.toContain('H5'))
  await waitFor(() => expect(holdsFilled(at)).toBe(true))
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
  await page.user.click(await screen.findByRole('button', { name: 'Edit a copy' }))
  await waitFor(() => expect(holdsFilled(at)).toBe(true))
})

it('keeps the filled map behind Undo after Start again on a link that cannot be read, twice', async () => {
  const at = firstSystem()
  keptSession({ [at]: '27' })
  const page = renderAt('/map?spaces=nonsense')
  await page.user.click(await screen.findByRole('button', { name: 'Start again' }))
  await screen.findByRole('heading', { name: 'Map builder' })
  page.navigate('/map?spaces=nonsense')
  await page.user.click(await screen.findByRole('button', { name: 'Start again' }))
  await screen.findByRole('heading', { name: 'Map builder' })
  expect(holdsFilled(at)).toBe(true)
})

it('keeps the filled map behind Undo when the old map is opened again and copied', async () => {
  const at = firstSystem()
  keptSession({ [at]: '27' })
  const old = writeLink(JSON.parse(localStorage.getItem('map-in-progress')!).now as never)
  const page = renderAt('/map?board=6-standard')
  await screen.findByRole('heading', { name: 'Map builder' })
  page.navigate(`/map${old.replace(/&homes=.*$/, '')}`)
  await page.user.click(await screen.findByRole('button', { name: 'Edit a copy' }))
  await waitFor(() => expect(holdsFilled(at)).toBe(true))
})

it('reads what is remembered when editing begins, not when the link was opened', async () => {
  const page = renderAt(shared)
  await screen.findByRole('heading', { name: 'Shared map' })
  const at = firstSystem()
  keptSession({ [at]: '27' })
  await page.user.click(button('Edit a copy'))
  await waitFor(() => expect(holdsFilled(at)).toBe(true))
})

it('shows the map its address holds after Back and Forward', async () => {
  const page = renderAt('/map?board=4-standard')
  await screen.findByRole('heading', { name: 'Map builder' })
  await waitFor(() => expect(address()).toContain('spaces='))
  await page.user.click(screen.getByRole('link', { name: 'Map builder' }))
  await page.user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(address()).not.toContain('_'))
  const dealt = address()
  page.go(-1)
  await screen.findByRole('heading', { name: 'Shared map' })
  expect(address()).not.toBe(dealt)
  page.go(1)
  await screen.findByRole('heading', { name: 'Map builder' })
  expect(address()).toBe(dealt)
  expect(document.querySelector('[data-space="0,-1"]')!.getAttribute('aria-label')).not.toContain('Empty')
})

it('shows the map of an older entry of the same address after a reload and an edit', async () => {
  const page = renderAt('/map?board=6-standard')
  await page.user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(address()).not.toContain('_'))
  const old = address()!
  await page.user.click(screen.getByRole('link', { name: 'Map builder' }))
  await waitFor(() => expect(address()).toBe(old))
  page.navigate('/boards')
  page.go(-1)
  await screen.findByRole('heading', { name: 'Map builder' })
  await page.user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(address()).not.toBe(old))
  const newer = address()
  page.go(-1)
  await screen.findByRole('heading', { name: 'Shared map' })
  expect(address()).toBe(old)
  page.go(1)
  await screen.findByRole('heading', { name: 'Map builder' })
  expect(address()).toBe(newer)
})

it('shows each entry its own map when going back and forward between the site bar link and Boards', async () => {
  const page = renderAt('/boards')
  await page.user.click(await screen.findByRole('link', { name: 'Map builder' }))
  await page.user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(address()).not.toContain('_'))
  const second = address()!
  await page.user.click(screen.getByRole('link', { name: 'Map builder' }))
  await waitFor(() => expect(address()).toBe(second))
  page.go(-1)
  await waitFor(() => expect(address()).toBe(second))
  page.go(-1)
  await waitFor(() => expect(address()).toBe('/boards'))
  page.go(1)
  await page.user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(address()).not.toBe(second))
  const third = address()
  page.go(1)
  await screen.findByRole('heading', { name: 'Shared map' })
  expect(address()).toBe(second)
  page.go(-1)
  await screen.findByRole('heading', { name: 'Map builder' })
  expect(address()).toBe(third)
})

it('carries on with the locks set in another tab when editing begins on the same map', async () => {
  const page = renderAt(shared)
  await screen.findByRole('heading', { name: 'Shared map' })
  const now = working(readLink(shared.replace('/map', ''))!)
  localStorage.setItem('map-in-progress', JSON.stringify({ now: { ...now, locked: ['0,-1'] }, past: [] }))
  await page.user.click(button('Edit a copy'))
  await page.user.click(place('0,-1'))
  expect(button('Unlock')).toBeTruthy()
  expect(JSON.parse(localStorage.getItem('map-in-progress')!).now.locked).toEqual(['0,-1'])
})

const blockStorage = () => {
  const blocked = () => { throw new DOMException('blocked', 'SecurityError') }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
}

it('keeps the selected system and the chosen seat when Map builder is pressed while editing', async () => {
  const { user } = renderAt('/map')
  await user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(address()).toMatch(/spaces=\d/))
  const before = address()
  await user.click(place('0,-1'))
  await user.click(button('Seat 1'))
  await user.click(screen.getByRole('link', { name: 'Map builder' }))
  await waitFor(() => expect(address()).toBe(before))
  expect(place('0,-1').getAttribute('aria-pressed')).toBe('true')
  expect(button('Seat 1').getAttribute('aria-pressed')).toBe('true')
  await user.click(button('Undo'))
  await waitFor(() => expect(address()).toContain('spaces=_,'))
})

it('keeps the map and its Undo steps when Map builder is pressed and the browser blocks storage', async () => {
  blockStorage()
  const { user } = renderAt('/map')
  await user.click(await screen.findByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(address()).toMatch(/spaces=\d/))
  const before = address()
  await user.click(screen.getByRole('link', { name: 'Map builder' }))
  await waitFor(() => expect(address()).toContain('spaces='))
  expect(address()).toBe(before)
  await user.click(button('Undo'))
  await waitFor(() => expect(address()).toContain('spaces=_,'))
})

it('keeps a copied map that has not been changed when Map builder is pressed and the browser blocks storage', async () => {
  blockStorage()
  const { user } = await edit()
  await user.click(screen.getByRole('link', { name: 'Map builder' }))
  await waitFor(() => expect(address()).toContain('spaces='))
  expect(address()).toContain('spaces=27,_,39')
})
