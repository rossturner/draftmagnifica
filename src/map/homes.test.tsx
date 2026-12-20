import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { tiles } from '../../worker/map/tiles.ts'
import { renderAt } from '../test/render.tsx'

const board = 'spaces=27,_,39,_,43,26,H0,_,_,_,_,_,H1,_,_,_,_,_'
const address = () => screen.getByTestId('where').textContent
const sets = (ids: string[]) => [...new Set(ids.filter(Boolean).map((id) => tiles.find((t) => t.id === id)!.expansion))].sort()

beforeEach(() => localStorage.clear())

const open = async (search: string) => {
  const { user } = renderAt(`/map?${search}`)
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  const homes = async () => {
    await user.click(document.querySelector('[data-space][aria-label^="Seat 1 home"]')!)
    await user.click(await screen.findByRole('combobox', { name: 'Home system' }))
    const ids = within(await screen.findByRole('listbox')).getAllByRole('option').map((o) => o.getAttribute('data-value')!)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    return ids
  }
  return { user, homes }
}

it('offers home systems from the expansions of the map, and from Discordant Stars once it is chosen', async () => {
  const { user, homes } = await open(`${board}&sets=pok`)
  expect(sets(await homes())).toEqual(['base', 'pok'])
  await user.click(screen.getByRole('button', { name: 'More' }))
  await user.click(await screen.findByRole('menuitem', { name: 'Options' }))
  await user.click(await screen.findByRole('checkbox', { name: 'Discordant Stars' }))
  await user.click(screen.getByRole('button', { name: 'Done' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitFor(() => expect(address()).toContain('sets=pok,ds'))
  expect(sets(await homes())).toEqual(['base', 'ds', 'pok'])
})

it('keeps offering the home system a seat already has', async () => {
  const { homes } = await open(`${board}&sets=&homes=4224,`)
  const ids = await homes()
  expect(ids).toContain('4224')
  expect(sets(ids)).toEqual(['base', 'ds'])
  expect(ids).not.toContain('4225')
})
