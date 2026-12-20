import { screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { boardBySlug } from '../../worker/map/boards.ts'
import { usualWeights } from '../../worker/map/value.ts'
import { remembered } from '../map/useMapEditor.ts'
import { address, button, edit, key, more, place, shared } from '../test/map.ts'
import { renderAt } from '../test/render.tsx'

const keptSession = (tiles: Record<string, string> = {}) => {
  const spaces = boardBySlug.get('6-standard')!.spaces
  const now = { map: { spaces, tiles, homes: {} }, expansions: ['pok'], weights: { ...usualWeights, tech: 0 }, locked: Object.keys(tiles), options: { pairs: false, redShare: 0.3, minAlpha: 0, minBeta: 0, minLegendary: 0, maxLegendary: 1 } }
  localStorage.setItem('map-in-progress', JSON.stringify({ now, past: [] }))
  return spaces.find((s) => s.kind === 'system')!
}
const storedPast = () => JSON.parse(localStorage.getItem('map-in-progress')!).past as { map: { tiles: Record<string, string> }; locked: string[] }[]
const firstSystem = () => key(boardBySlug.get('6-standard')!.spaces.find((s) => s.kind === 'system')!)
const holdsFilled = (at: string) => storedPast().some((w) => w.map.tiles[at] === '27' && w.locked.includes(at))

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

it('keeps the map in progress when the browser remembers it without the newer seat values', async () => {
  const at = key(keptSession({ '0,-1': '27' }))
  expect(at).toBeTruthy()
  const session = JSON.parse(localStorage.getItem('map-in-progress')!)
  session.now.weights = { tech: 0.5, legendary: 1, hopesEnd: 2, industrex: 2, emelpar: 3, station: 1, scar: 2, distance: 3, supernova: -2, nebula: -1 }
  localStorage.setItem('map-in-progress', JSON.stringify({ now: session.now, past: [session.now] }))
  expect(remembered()).toMatchObject({ now: { map: { tiles: { '0,-1': '27' } }, weights: usualWeights }, past: [{ weights: usualWeights }] })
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

it('chooses another board layout from the menu and brings the last map back with one Undo', async () => {
  const { user } = await edit(`${shared},te,us`)
  await more(user, 'Choose another board layout')
  await user.click(await screen.findByRole('link', { name: /^Standard 30 systems/ }))
  await waitFor(() => expect(address()).toContain('H5'))
  await user.click(button('Undo'))
  await waitFor(() => expect(address()).toContain('spaces=27,_,39'))
})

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
