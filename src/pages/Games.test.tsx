import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { refuse, renderAt } from '../test/render.tsx'

const signedIn = { 'GET /api/auth/me': { organiser: { displayName: 'Rachel' } } }
const listed = (id: string, title: string, stage: string, plannedDate: string | null, playerCount: number, doneCount: number) => ({
  id,
  title,
  stage,
  plannedDate,
  playerCount,
  doneCount,
  createdAt: '2026-12-01T10:00:00.000Z',
})
const games = [
  listed('g1', 'Spring campaign', 'setting_up', '2027-03', 5, 5),
  listed('g2', 'Solstice Showdown', 'ranking', '2027-01-16', 6, 4),
  listed('g3', 'Older draft', 'banning', null, 4, 1),
  listed('g4', 'Birthday game', 'ready', null, 4, 4),
]

describe('My games', () => {
  it('lists each game with its date, its step and its progress', async () => {
    renderAt('/games', { ...signedIn, 'GET /api/games': { games } })
    const card = (title: string) => within(screen.getByRole('link', { name: new RegExp(title) }))
    expect(within(await screen.findByRole('link', { name: /Solstice Showdown/ })).getByText('Saturday 16 January 2027')).toBeTruthy()
    expect(card('Solstice Showdown').getByText('Choose factions')).toBeTruthy()
    expect(card('Solstice Showdown').getByText('4 of 6 players have finished this step')).toBeTruthy()
    expect(card('Spring campaign').getByText('March 2027')).toBeTruthy()
    expect(card('Spring campaign').getByText('Not started')).toBeTruthy()
    expect(card('Spring campaign').getByText('5 players')).toBeTruthy()
    expect(card('Older draft').getByText('No date set')).toBeTruthy()
    expect(card('Older draft').getByText('1 of 4 players has finished this step')).toBeTruthy()
    expect(card('Birthday game').getByText('Ready to play')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Solstice Showdown/ }).getAttribute('href')).toBe('/game/g2')
  })

  it('marks only the newest game that is waiting on players', async () => {
    renderAt('/games', { ...signedIn, 'GET /api/games': { games } })
    await screen.findByRole('link', { name: /Solstice Showdown/ })
    const marked = screen.getAllByRole('link').filter((link) => link.dataset.waiting === 'true')
    expect(marked.map((link) => link.getAttribute('href'))).toEqual(['/game/g2'])
  })

  it('never mentions the limit on games', async () => {
    renderAt('/games', { ...signedIn, 'GET /api/games': { games } })
    await screen.findByRole('link', { name: /Solstice Showdown/ })
    expect(screen.queryByText(/50|limit|up to/i)).toBeNull()
    expect(screen.getByRole('link', { name: 'New game' }).getAttribute('href')).toBe('/games/new')
  })

  it('tells an organiser with no games how to start and where other games would be', async () => {
    renderAt('/games', { ...signedIn, 'GET /api/games': { games: [] } })
    expect(await screen.findByText('You have not created a game yet.')).toBeTruthy()
    expect(screen.getByText('Games made with a different sign-in appear when you sign in that way.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'New game' })).toBeTruthy()
  })

  it('sends someone who is not signed in to the homepage', async () => {
    renderAt('/games')
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/'))
  })

  it('says when the games could not be loaded and tries again', async () => {
    let attempts = 0
    const { user } = renderAt('/games', {
      ...signedIn,
      'GET /api/games': () => (++attempts === 1 ? refuse(500, 'Something went wrong.') : { games }),
    })
    expect(await screen.findByText('Something went wrong.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('link', { name: /Solstice Showdown/ })).toBeTruthy()
  })
})

describe('My games when the account cannot be checked', () => {
  it('says so and tries again', async () => {
    let attempts = 0
    const { user } = renderAt('/games', {
      'GET /api/auth/me': () => (++attempts === 1 ? refuse(500, 'Something went wrong.') : { organiser: { displayName: 'Rachel' } }),
      'GET /api/games': { games },
    })
    expect(await screen.findByText('Something went wrong.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('link', { name: /Solstice Showdown/ })).toBeTruthy()
  })
})

describe('the account menu', () => {
  it('says so and stays when signing out fails', async () => {
    const { user } = renderAt('/games', {
      ...signedIn,
      'GET /api/games': { games },
      'POST /api/auth/sign-out': () => refuse(500, 'Sign out failed.'),
    })
    await user.click(await screen.findByRole('button', { name: 'Rachel' }))
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }))
    expect(await screen.findByText('Sign out failed.')).toBeTruthy()
    expect(screen.getByTestId('where').textContent).toBe('/games')
  })

  it('signs the organiser out and returns to the homepage', async () => {
    const { user, calls } = renderAt('/games', { ...signedIn, 'GET /api/games': { games }, 'POST /api/auth/sign-out': { ok: true } })
    await user.click(await screen.findByRole('button', { name: 'Rachel' }))
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }))
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/'))
    expect(calls.some((call) => call.method === 'POST' && call.path === '/api/auth/sign-out')).toBe(true)
  })

  it('deletes the account only after the organiser types the confirmation', async () => {
    const { user, calls } = renderAt('/games', { ...signedIn, 'GET /api/games': { games }, 'DELETE /api/auth/me': { ok: true } })
    await user.click(await screen.findByRole('button', { name: 'Rachel' }))
    await user.click(screen.getByRole('menuitem', { name: 'Delete my account' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Delete your account' }))
    expect(dialog.getByText(/every game you have created/)).toBeTruthy()
    expect(dialog.getByText(/games that have not been played yet and games that are under way/)).toBeTruthy()
    expect(dialog.getByText('Players’ links to those games will stop working.')).toBeTruthy()
    expect(dialog.getByText('This cannot be undone.')).toBeTruthy()
    expect(dialog.getByText('You have created 4 games.')).toBeTruthy()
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

  it('changes the organiser’s name from the menu', async () => {
    const { user, calls } = renderAt('/games', {
      ...signedIn,
      'GET /api/games': { games },
      'PUT /api/auth/me': ({ body }: { body: { displayName: string } }) => ({ organiser: { displayName: body.displayName.trim() } }),
    })
    await user.click(await screen.findByRole('button', { name: 'Rachel' }))
    await user.click(screen.getByRole('menuitem', { name: 'Change my name' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Change your name' }))
    const field = dialog.getByRole('textbox', { name: 'Name' }) as HTMLInputElement
    expect(field.value).toBe('Rachel')
    await user.clear(field)
    await user.type(field, 'Rach')
    await user.click(dialog.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await screen.findByRole('button', { name: 'Rach' })).toBeTruthy()
    expect(calls.find((call) => call.method === 'PUT' && call.path === '/api/auth/me')?.body).toEqual({ displayName: 'Rach' })
  })

  it('keeps the dialog open and explains when the name is refused', async () => {
    const { user } = renderAt('/games', {
      ...signedIn,
      'GET /api/games': { games },
      'PUT /api/auth/me': () => refuse(400, 'A name can be at most 40 characters.', 'displayName'),
    })
    await user.click(await screen.findByRole('button', { name: 'Rachel' }))
    await user.click(screen.getByRole('menuitem', { name: 'Change my name' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Change your name' }))
    await user.click(dialog.getByRole('button', { name: 'Save' }))
    expect(await dialog.findByText('A name can be at most 40 characters.')).toBeTruthy()
    await user.click(dialog.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('button', { name: 'Rachel' })).toBeTruthy()
  })

  it('keeps the account when the dialog is cancelled', async () => {
    const { user, calls } = renderAt('/games', { ...signedIn, 'GET /api/games': { games } })
    await user.click(await screen.findByRole('button', { name: 'Rachel' }))
    await user.click(screen.getByRole('menuitem', { name: 'Delete my account' }))
    await user.click(screen.getByRole('button', { name: 'Keep my account' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.some((call) => call.method === 'DELETE')).toBe(false)
  })

  it('tells assistive technology that the name opens a menu', async () => {
    const { user } = renderAt('/games', { ...signedIn, 'GET /api/games': { games } })
    const chip = await screen.findByRole('button', { name: 'Rachel' })
    expect(chip.getAttribute('aria-haspopup')).toBe('menu')
    expect(chip.getAttribute('aria-expanded')).toBe('false')
    await user.click(chip)
    expect(chip.getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById(chip.getAttribute('aria-controls')!)).toBe(screen.getByRole('menu'))
  })

  it('shows the sign-out failure beside the name at the top right', async () => {
    const { user } = renderAt('/games', {
      ...signedIn,
      'GET /api/games': { games },
      'POST /api/auth/sign-out': () => refuse(500, 'Sign out failed.'),
    })
    await user.click(await screen.findByRole('button', { name: 'Rachel' }))
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }))
    const message = await screen.findByText('Sign out failed.')
    expect(message.closest('.MuiSnackbar-root')!.classList.contains('MuiSnackbar-anchorOriginTopRight')).toBe(true)
  })

  it('says when the number of games could not be loaded', async () => {
    const { user } = renderAt('/terms', { ...signedIn, 'GET /api/games': () => refuse(500, 'Something went wrong.') })
    await user.click(await screen.findByRole('button', { name: 'Rachel' }))
    await user.click(screen.getByRole('menuitem', { name: 'Delete my account' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Delete your account' }))
    expect(await dialog.findByText('The number of games you have created could not be loaded.')).toBeTruthy()
  })

  it('stays open while the account is being deleted', async () => {
    let finish: (value: unknown) => void = () => {}
    const { user } = renderAt('/games', {
      ...signedIn,
      'GET /api/games': { games },
      'DELETE /api/auth/me': () => new Promise((resolve) => (finish = resolve)),
    })
    await user.click(await screen.findByRole('button', { name: 'Rachel' }))
    await user.click(screen.getByRole('menuitem', { name: 'Delete my account' }))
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
