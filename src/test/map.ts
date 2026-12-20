import { screen } from '@testing-library/react'
import { spaceKey } from '../../worker/map/spaces.ts'
import { renderAt } from './render.tsx'

export const shared = '/map?spaces=27,_,39,_,43,26,H0,_,_,_,_,_,H1,_,_,_,_,_&sets=pok'
export const place = (key: string) => document.querySelector(`[data-space="${key}"]`)!
export const address = () => screen.getByTestId('where').textContent
export const button = (name: string | RegExp) => screen.getByRole('button', { name })
export const edit = async (path = shared) => {
  const page = renderAt(path)
  await page.user.click(await screen.findByRole('button', { name: 'Edit' }))
  return page
}
export const more = async (user: ReturnType<typeof renderAt>['user'], item: string) => {
  await user.click(await screen.findByRole('button', { name: 'More' }))
  await user.click(await screen.findByRole('menuitem', { name: item }))
}
export const key = (s: { q: number; r: number }) => spaceKey(s as never)
