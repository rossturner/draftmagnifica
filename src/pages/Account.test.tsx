import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { organiser } from '../test/fixtures.ts'
import { enter, refuse, renderAt } from '../test/render.tsx'

const games = { 'GET /api/games': { games: [1, 2, 3, 4].map((n) => ({ id: `g${n}` })) } }

describe('the account page', () => {
  it('changes the organiser’s name', async () => {
    const { user, calls } = renderAt('/account', {
      ...organiser,
      'PUT /api/auth/me': ({ body }: { body: { displayName: string } }) => ({
        organiser: { displayName: body.displayName.trim(), email: 'rachel@example.com' },
      }),
    })
    const field = (await screen.findByRole('textbox', { name: 'Name' })) as HTMLInputElement
    expect(field.value).toBe('Rachel')
    await user.clear(field)
    await enter(user, field, 'Rach')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('link', { name: 'Rach' })).toBeTruthy()
    expect(screen.getByText('Saved.')).toBeTruthy()
    expect(calls.find((call) => call.method === 'PUT' && call.path === '/api/auth/me')?.body).toEqual({ displayName: 'Rach' })
  })

  it('signs the organiser out and returns to the homepage', async () => {
    const { user, calls } = renderAt('/account', { ...organiser, 'POST /api/auth/sign-out': { ok: true } })
    await user.click(await screen.findByRole('button', { name: 'Sign out' }))
    expect(calls.some((call) => call.path === '/api/auth/sign-out')).toBe(false)
    await user.click(within(screen.getByRole('dialog', { name: 'Sign out?' })).getByRole('button', { name: 'Sign out' }))
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/'))
    expect(calls.some((call) => call.method === 'POST' && call.path === '/api/auth/sign-out')).toBe(true)
  })

  it('says so and stays when signing out fails', async () => {
    const { user } = renderAt('/account', { ...organiser, 'POST /api/auth/sign-out': () => refuse(500, 'Sign out failed.') })
    await user.click(await screen.findByRole('button', { name: 'Sign out' }))
    await user.click(within(screen.getByRole('dialog', { name: 'Sign out?' })).getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByText('Sign out failed.')).toBeTruthy()
    expect(screen.getByTestId('where').textContent).toBe('/account')
  })

  it('deletes the account only after the organiser types the confirmation', async () => {
    const { user, calls } = renderAt('/account', { ...organiser, ...games, 'DELETE /api/auth/me': { ok: true } })
    await user.click(await screen.findByRole('button', { name: 'Delete my account' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Delete your account' }))
    expect(dialog.getByText(/every game you have created/)).toBeTruthy()
    expect(dialog.getByText(/games that have not been played yet and games that are under way/)).toBeTruthy()
    expect(dialog.getByText('Players’ links to those games will stop working.')).toBeTruthy()
    expect(dialog.getByText('This cannot be undone.')).toBeTruthy()
    expect(await dialog.findByText('You have created 4 games.')).toBeTruthy()
    const confirm = dialog.getByRole('button', { name: 'Delete my account and all my games' }) as HTMLButtonElement
    expect(confirm.disabled).toBe(true)
    await enter(user, dialog.getByRole('textbox'), 'delete my account')
    expect(confirm.disabled).toBe(true)
    await enter(user, dialog.getByRole('textbox'), ' and all my games')
    expect(confirm.disabled).toBe(false)
    await user.click(confirm)
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/'))
    expect(calls.some((call) => call.method === 'DELETE' && call.path === '/api/auth/me')).toBe(true)
  })
})
