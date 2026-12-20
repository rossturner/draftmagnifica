import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { renderAt } from '../test/render.tsx'

const shared = '/map?spaces=27,_,39,_,43,26,H0,_,_,_,_,_,H1,_,_,_,_,_&sets=pok'
const address = () => new URLSearchParams(screen.getByTestId('where').textContent!.split('?')[1])
const title = (name: string) => screen.findByRole('heading', { level: 1, name })

beforeEach(() => localStorage.clear())

it('names a map, puts the name in the address and removes it again', async () => {
  const { user } = renderAt(shared)
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  const rename = async (text: string) => {
    await user.click(screen.getByRole('button', { name: 'Change the map name' }))
    const field = within(await screen.findByRole('dialog', { name: 'Map name' })).getByRole('textbox', { name: 'Name' })
    await user.clear(field)
    await user.type(field, `${text}{Enter}`)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  }
  await rename(' Friday & co ')
  await title('Friday & co')
  await waitFor(() => expect(address().get('name')).toBe('Friday & co'))
  expect(address().get('spaces')).toContain('27,_,39')
  await rename(' ')
  await title('Map builder')
  await waitFor(() => expect(address().has('name')).toBe(false))
})

it('shows the name of a shared map without offering to change it', async () => {
  renderAt(`${shared}&name=Friday+night`)
  await title('Friday night')
  expect(screen.queryByRole('button', { name: 'Change the map name' })).toBeNull()
})
