import { screen, waitFor, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { address, button, edit, place, shared } from '../test/map.ts'
import { enter, renderAt } from '../test/render.tsx'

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
  await enter(user, within(picker).getByLabelText('Tile number or planet'), 'lodor')
  expect(within(picker).getAllByRole('img').map((tile) => tile.getAttribute('aria-label'))).toEqual(['System 26: Lodor, alpha wormhole'])
  await user.clear(within(picker).getByLabelText('Tile number or planet'))
  await enter(user, within(picker).getByLabelText('Tile number or planet'), '35')
  await user.click(within(picker).getByRole('button', { name: /35$/ }))
  await waitFor(() => expect(address()).toContain('spaces=27,35,39'))
})

it('keeps a locked tile when the map is randomised', async () => {
  const { user } = renderAt(shared)
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  await user.click(place('0,-1'))
  await user.click(button('Lock'))
  await user.click(button('Randomise'))
  await waitFor(() => expect(address()).toMatch(/spaces=27,[^_]+$/))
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

it('imports a map string and asks which tool it is from when that matters', async () => {
  const { user } = renderAt('/map?board=6-standard')
  await user.click(await screen.findByRole('button', { name: 'More' }))
  await user.click(await screen.findByRole('menuitem', { name: 'Import and export' }))
  const dialog = await screen.findByRole('dialog', { name: 'Import and export' })
  await enter(user, within(dialog).getByLabelText('Map string'), '4227 45 63 4228 26 75')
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

it('moves between systems with the arrow keys and selects with Enter', async () => {
  const { user } = renderAt(shared)
  await screen.findByRole('heading', { name: 'Shared map' })
  ;(place('0,0') as SVGElement).focus()
  await user.keyboard('{ArrowUp}')
  expect(document.activeElement).toBe(place('0,-1'))
  await user.keyboard('{Enter}')
  expect(place('0,-1').getAttribute('aria-pressed')).toBe('true')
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

const seatKey = (seat: number) => document.querySelector(`[data-space][aria-label^="Seat ${seat} home"]`)!.getAttribute('data-space')!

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

it('tells someone who opens the link which values were changed', async () => {
  renderAt(`${shared}&worth=tech:0`)
  expect(await screen.findByText('Changed in the options: technology specialty 0.')).toBeTruthy()
})

