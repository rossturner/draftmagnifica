import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { organiser } from '../test/fixtures.ts'
import { refuse, renderAt } from '../test/render.tsx'

const games = { 'GET /api/games': { games: [1, 2, 3, 4].map((n) => ({ id: `g${n}` })) } }

describe('the account page', () => {
  it('opens from the organiser’s name at the top of every page', async () => {
    const { user } = renderAt('/terms', organiser)
    await user.click(await screen.findByRole('link', { name: 'Rachel' }))
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/account'))
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('shows the email address without letting it be changed', async () => {
    renderAt('/account', organiser)
    expect(await screen.findByText('rachel@example.com')).toBeTruthy()
    expect(screen.queryByRole('textbox', { name: 'Email address' })).toBeNull()
  })

  it('says when there is no email address yet', async () => {
    renderAt('/account', { 'GET /api/auth/me': { organiser: { displayName: 'Rachel', email: null } } })
    expect(await screen.findByText('Not known yet. It is taken from Google or Discord when you sign in.')).toBeTruthy()
  })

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
    await user.type(field, 'Rach')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('link', { name: 'Rach' })).toBeTruthy()
    expect(screen.getByText('Saved.')).toBeTruthy()
    expect(calls.find((call) => call.method === 'PUT' && call.path === '/api/auth/me')?.body).toEqual({ displayName: 'Rach' })
  })

  it('explains a refused name beside the field', async () => {
    const { user } = renderAt('/account', {
      ...organiser,
      'PUT /api/auth/me': () => refuse(400, 'A name can be at most 40 characters.', 'displayName'),
    })
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    expect(await screen.findByText('A name can be at most 40 characters.')).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Name' }).getAttribute('aria-invalid')).toBe('true')
  })

  it('sends someone who is not signed in to the homepage', async () => {
    renderAt('/account')
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/'))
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

  it('stays signed in when the sign-out is cancelled', async () => {
    const { user, calls } = renderAt('/account', organiser)
    await user.click(await screen.findByRole('button', { name: 'Sign out' }))
    await user.click(screen.getByRole('button', { name: 'Stay signed in' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.some((call) => call.path === '/api/auth/sign-out')).toBe(false)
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
    await user.type(dialog.getByRole('textbox'), 'delete my account')
    expect(confirm.disabled).toBe(true)
    await user.type(dialog.getByRole('textbox'), ' and all my games')
    expect(confirm.disabled).toBe(false)
    await user.click(confirm)
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/'))
    expect(calls.some((call) => call.method === 'DELETE' && call.path === '/api/auth/me')).toBe(true)
  })

  it('keeps the account when the dialog is cancelled', async () => {
    const { user, calls } = renderAt('/account', { ...organiser, ...games })
    await user.click(await screen.findByRole('button', { name: 'Delete my account' }))
    await user.click(screen.getByRole('button', { name: 'Keep my account' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.some((call) => call.method === 'DELETE')).toBe(false)
  })

  it('says when the number of games could not be loaded', async () => {
    const { user } = renderAt('/account', { ...organiser, 'GET /api/games': () => refuse(500, 'Something went wrong.') })
    await user.click(await screen.findByRole('button', { name: 'Delete my account' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Delete your account' }))
    expect(await dialog.findByText('The number of games you have created could not be loaded.')).toBeTruthy()
  })

  it('stays open while the account is being deleted', async () => {
    let finish: (value: unknown) => void = () => {}
    const { user } = renderAt('/account', {
      ...organiser,
      ...games,
      'DELETE /api/auth/me': () => new Promise((resolve) => (finish = resolve)),
    })
    await user.click(await screen.findByRole('button', { name: 'Delete my account' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Delete your account' }))
    await user.type(dialog.getByRole('textbox'), 'delete my account and all my games')
    await user.click(dialog.getByRole('button', { name: 'Delete my account and all my games' }))
    expect((dialog.getByRole('button', { name: 'Keep my account' }) as HTMLButtonElement).disabled).toBe(true)
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: 'Delete your account' })).toBeTruthy()
    finish({ ok: true })
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/'))
  })
})
