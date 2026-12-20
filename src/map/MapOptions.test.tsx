import { screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { address, button, edit, more } from '../test/map.ts'
import { enter, renderAt } from '../test/render.tsx'

const setWorth = async (user: ReturnType<typeof renderAt>['user'], label: string, text: string) => {
  const field = await screen.findByLabelText(label)
  await user.clear(field)
  await enter(user, field, text)
  await user.tab()
}

it('changes the values when something is said to be worth more', async () => {
  const { user } = await edit('/map?spaces=27,_,39,_,43,26,H0,_,_,_,_,_,H1,_,_,_,_,_&sets=pok')
  const before = screen.getByRole('table').textContent
  await user.click(button('Edit scoring'))
  await setWorth(user, 'Technology specialty', '2.5')
  await user.click(button('Done'))
  await waitFor(() => expect(address()).toContain('worth=tech:2.5'))
  expect(screen.getByRole('table').textContent).not.toBe(before)
})

it('holds a number while it is typed and saves it as one step', async () => {
  const { user } = await edit()
  const steps = () => JSON.parse(localStorage.getItem('map-in-progress')!).past.length as number
  await waitFor(() => expect(steps()).toBe(0))
  await more(user, 'Options')
  const field = await screen.findByLabelText('Share of red systems (%)')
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

it('keeps the least number of legendary planets from passing the most', async () => {
  const { user } = await edit()
  const options = () => JSON.parse(localStorage.getItem('map-in-progress')!).now.options
  await more(user, 'Options')
  await setWorth(user, 'Maximum legendary planets', '2')
  await setWorth(user, 'Minimum legendary planets', '5')
  await user.click(button('Done'))
  await waitFor(() => expect(options()).toMatchObject({ minLegendary: 5, maxLegendary: 5 }))
})

it('rounds a value to two places and keeps the field in use after Enter', async () => {
  const { user } = await edit()
  await more(user, 'Seat scoring')
  const field = await screen.findByLabelText('Entropic scar')
  await user.clear(field)
  await user.type(field, '0.0712{Enter}')
  await waitFor(() => expect(address()).toContain('worth=scar:0.07'))
  expect(address()).toMatch(/scar:0\.07$/)
  expect(document.activeElement).toBe(field)
  expect(field).toHaveProperty('value', '0.07')
})
