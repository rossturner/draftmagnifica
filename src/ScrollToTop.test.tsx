import { screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { renderAt } from './test/render.tsx'

beforeEach(() => localStorage.clear())

it('opens a page at its top, and leaves the scroll alone on Back and on a change to a map', async () => {
  const scroll = vi.spyOn(window, 'scrollTo')
  const { user, go } = renderAt('/boards')
  await user.click(await screen.findByRole('link', { name: /^Six systems each/ }))
  await screen.findByRole('heading', { name: 'Map builder' })
  expect(scroll.mock.calls).toEqual([[0, 0]])
  await user.click(screen.getByRole('button', { name: 'Randomise' }))
  await waitFor(() => expect(screen.getByTestId('where').textContent).toMatch(/spaces=\d/))
  go(-1)
  await screen.findByRole('heading', { name: 'Board layouts' })
  expect(scroll).toHaveBeenCalledTimes(1)
})
