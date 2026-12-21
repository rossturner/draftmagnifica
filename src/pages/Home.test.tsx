import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { organiser } from '../test/fixtures.ts'
import { renderAt } from '../test/render.tsx'

describe('the homepage', () => {
  it('offers both ways to sign in', async () => {
    renderAt('/')
    expect((await screen.findByRole('link', { name: 'Sign in with Google' })).getAttribute('href')).toBe('/api/auth/google/start')
    expect(screen.getByRole('link', { name: 'Sign in with Discord' }).getAttribute('href')).toBe('/api/auth/discord/start')
  })

  it('offers a signed-in organiser a new game in place of signing in', async () => {
    renderAt('/', organiser)
    const main = within(screen.getByRole('main'))
    expect((await main.findByRole('link', { name: 'New game' })).getAttribute('href')).toBe('/games/new')
    expect(screen.queryByRole('link', { name: 'Sign in with Google' })).toBeNull()
  })

  it('says when sign-in failed and clears that from the address', async () => {
    renderAt('/?sign-in=failed')
    expect(await screen.findByText('Sign-in did not work. Try again.')).toBeTruthy()
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/'))
    expect(screen.getByText('Sign-in did not work. Try again.')).toBeTruthy()
  })
})
