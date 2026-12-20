import { screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { address, button, edit, place } from '../test/map.ts'
import { renderAt } from '../test/render.tsx'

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

it('unlocks a system whose space is removed', async () => {
  const { user } = await edit()
  await user.click(place('0,-1'))
  await user.click(button('Lock'))
  await user.click(button('Change board layout'))
  await user.click(button('Remove'))
  await user.click(place('0,-1'))
  await waitFor(() => expect(JSON.parse(localStorage.getItem('map-in-progress')!).now.locked).toEqual([]))
})
