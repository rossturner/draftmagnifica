import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { readLink, usualOptions, writeSaved } from '../../worker/map/link.ts'
import { copy } from '../copy.ts'
import { remembered } from '../map/useMapEditor.ts'
import type { SavedMap } from '../queries.ts'
import { organiser } from '../test/fixtures.ts'
import { button, more, place, shared } from '../test/map.ts'
import { enter, refuse, renderAt, type Served } from '../test/render.tsx'

const plain = readLink(shared.slice('/map'.length))!
const link = (name: string) => writeSaved({ ...plain, name, locked: [], options: usualOptions(plain.map) })
const [a, b] = ['aaaaaaaa-0000-4000-8000-000000000000', 'bbbbbbbb-0000-4000-8000-000000000000']
const saved = (id: string, name: string): SavedMap => ({ id, link: link(name), savedAt: '2026-12-20T12:00:00.000Z' })

const library = (...maps: SavedMap[]): Served => {
  let held = maps
  const idIn = (url: URL) => url.pathname.split('/').at(-1)!
  return {
    ...organiser,
    'GET /api/maps': () => ({ maps: held }),
    'PUT /api/maps/*': ({ url, body }: { url: URL; body: { link: string } }) => {
      const next = { id: idIn(url), link: body.link, savedAt: '2026-12-21T12:00:00.000Z' }
      held = [next, ...held.filter((m) => m.id !== next.id)]
      return next
    },
    'DELETE /api/maps/*': ({ url }: { url: URL }) => {
      held = held.filter((m) => m.id !== idIn(url))
      return { ok: true }
    },
  }
}
const puts = (calls: { method: string; path: string; body: unknown }[]) =>
  calls.filter((c) => c.method === 'PUT').map((c) => ({ id: c.path.split('/').at(-1), name: readLink((c.body as { link: string }).link)!.name }))

it('asks for a name at the first save, then saves changes to the same map, or to a new one', async () => {
  const { user, calls } = renderAt('/map?board=6-standard', library())
  await screen.findByRole('link', { name: 'My maps' })
  await user.click(button('Save'))
  const dialog = await screen.findByRole('dialog', { name: 'Map name' })
  await enter(user, within(dialog).getByLabelText('Name'), 'Friday')
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  await screen.findByRole('button', { name: 'Saved' })
  await user.click(button('Fill empty spaces'))
  await user.click(button('Save'))
  await screen.findByRole('button', { name: 'Saved' })
  await more(user, 'Save as a new map')
  await user.click(within(await screen.findByRole('dialog', { name: 'Map name' })).getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(puts(calls)).toHaveLength(3))
  const [first, second, third] = puts(calls)
  expect(first!.name).toBe('Friday')
  expect(second!.id).toBe(first!.id)
  expect(third!.id).not.toBe(first!.id)
})

it('saves the map that Undo returned to, not the one opened over it', async () => {
  const { user, calls, navigate } = renderAt('/maps', library(saved(a, 'First'), saved(b, 'Second')))
  await user.click(await screen.findByRole('link', { name: /First/ }))
  await user.click(await screen.findByRole('button', { name: 'Randomise' }))
  navigate('/maps')
  await user.click(await screen.findByRole('link', { name: /Second/ }))
  await screen.findByRole('heading', { name: 'Second' })
  await user.click(button('Undo'))
  await screen.findByRole('heading', { name: 'First' })
  await user.click(button('Save'))
  await waitFor(() => expect(puts(calls)).toEqual([{ id: a, name: 'First' }]))
})

it('saves locks and options, and brings them back when the map is opened again', async () => {
  const { user, navigate } = renderAt('/maps', library(saved(a, 'First')))
  await user.click(await screen.findByRole('link', { name: /First/ }))
  await screen.findByRole('button', { name: 'Saved' })
  await user.click(place('0,-1'))
  await user.click(button('Lock'))
  await more(user, 'Options')
  await user.click(await screen.findByRole('checkbox', { name: copy.map.option.pairs }))
  await user.click(button('Done'))
  await user.click(await screen.findByRole('button', { name: 'Save' }))
  await screen.findByRole('button', { name: 'Saved' })
  navigate('/maps')
  localStorage.clear()
  await user.click(await screen.findByRole('link', { name: /First/ }))
  await screen.findByRole('button', { name: 'Saved' })
  expect(remembered()!.now).toMatchObject({ locked: ['0,-1'], options: { pairs: false } })
})

it('saves a separate copy when the map belongs to another sign-in', async () => {
  const { user, calls } = renderAt(`/map${link('Friday')}&saved=${a}`, {
    ...library(),
    [`PUT /api/maps/${a}`]: () => refuse(404, 'This map is not in My maps.'),
  })
  await screen.findByRole('link', { name: 'My maps' })
  await user.click(button('Save'))
  await screen.findByRole('button', { name: 'Saved' })
  expect(new Set(puts(calls).map((put) => put.id)).size).toBe(2)
})

it('keeps a shared map for after signing in to save it', async () => {
  const { user } = renderAt(`/map${link('Friday')}`)
  await screen.findByRole('button', { name: 'Sign in' })
  await user.click(button('Save'))
  const google = within(await screen.findByRole('dialog', { name: 'Sign in to save this map' })).getByRole('link', { name: 'Sign in with Google' })
  expect(google.getAttribute('href')).toBe('/api/auth/google/start?to=map')
  google.addEventListener('click', (event) => event.preventDefault())
  fireEvent.click(google)
  expect(JSON.parse(localStorage.getItem('map-in-progress')!).now).toMatchObject({ name: 'Friday', map: { tiles: { '0,-1': '27' } } })
})

it('deletes a map after asking', async () => {
  const { user, calls } = renderAt('/maps', library(saved(a, 'First'), saved(b, 'Second')))
  await user.click(await screen.findByRole('button', { name: 'Delete First' }))
  expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
  await user.click(await screen.findByRole('button', { name: 'Delete map' }))
  await waitFor(() => expect(screen.queryByRole('link', { name: /First/ })).toBeNull())
  expect(calls.filter((c) => c.method === 'DELETE').map((c) => c.path)).toEqual([`/api/maps/${a}`])
})
