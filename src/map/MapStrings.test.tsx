import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { renderAt } from '../test/render.tsx'

const spaces = '121A:180,64,27,122A,29,100,108,87A:180,62,48,40,124A,79,123A,78,67,77,88A:180,86A:180,84A:180,44,H0,114,23,H1,21,120A:120,85A,119A:60,110,H2,70,102,H3,31,83A:180'
const address = () => new URLSearchParams(screen.getByTestId('where').textContent!.split('?')[1])

beforeEach(() => localStorage.clear())

const paste = async (text: string) => {
  const { user } = renderAt('/map?board=6-standard')
  await user.click(await screen.findByRole('button', { name: 'More' }))
  await user.click(await screen.findByRole('menuitem', { name: 'Import and export' }))
  const dialog = within(await screen.findByRole('dialog', { name: 'Import and export' }))
  await user.click(dialog.getByRole('textbox', { name: 'Map string' }))
  await user.paste(text)
  return { user, dialog }
}

it('imports everything in a pasted link to a map', async () => {
  const { user, dialog } = await paste(` https://maps.example/map?spaces=${spaces}&sets=pok,te,us&homes=1,,4227,&name=Friday+night&worth=tech:0\n`)
  expect(dialog.queryByRole('button', { name: 'Milty draft' })).toBeNull()
  await user.click(dialog.getByRole('button', { name: 'Open this map' }))
  await waitFor(() => expect(Object.fromEntries(address())).toEqual({ spaces, sets: 'pok,te,us', homes: '1,,4227,', name: 'Friday night', worth: 'tech:0' }))
})

it('refuses a link that has no map in it', async () => {
  const { dialog } = await paste('https://maps.example/map?spaces=27,30&sets=pok')
  expect(dialog.getByText('This map string cannot be read.')).toBeTruthy()
  expect(dialog.getByRole('button', { name: 'Open this map' })).toHaveProperty('disabled', true)
})
