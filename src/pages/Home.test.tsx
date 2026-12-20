import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { organiser } from '../test/fixtures.ts'
import { refuse, renderAt } from '../test/render.tsx'

describe('the homepage', () => {
  it('says what the site is for and offers both ways to sign in', async () => {
    renderAt('/')
    expect(screen.getByRole('heading', { level: 1, name: 'Organise your Twilight Imperium game' })).toBeTruthy()
    expect(screen.getByText('Set up the game with your group before game day.')).toBeTruthy()
    expect((await screen.findByRole('link', { name: 'Sign in with Google' })).getAttribute('href')).toBe('/api/auth/google/start')
    expect(screen.getByRole('link', { name: 'Sign in with Discord' }).getAttribute('href')).toBe('/api/auth/discord/start')
    expect(screen.getByText('Only the organiser signs in. Players join from a link the organiser sends them.')).toBeTruthy()
  })

  it('still offers both ways to sign in when the sign-in check fails', async () => {
    renderAt('/', { 'GET /api/auth/me': refuse(500, 'Failed.') })
    expect((await screen.findByRole('link', { name: 'Sign in with Google' })).getAttribute('href')).toBe('/api/auth/google/start')
    expect(screen.getByRole('link', { name: 'Sign in with Discord' })).toBeTruthy()
    expect(screen.getByText('Only the organiser signs in. Players join from a link the organiser sends them.')).toBeTruthy()
  })

  it('offers a signed-in organiser their games in place of signing in', async () => {
    renderAt('/', organiser)
    const main = within(screen.getByRole('main'))
    expect((await main.findByRole('link', { name: 'My games' })).getAttribute('href')).toBe('/games')
    expect(screen.queryByRole('link', { name: 'Sign in with Google' })).toBeNull()
  })

  it('says when sign-in failed and clears that from the address', async () => {
    renderAt('/?sign-in=failed')
    expect(await screen.findByText('Sign-in did not work. Try again.')).toBeTruthy()
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/'))
    expect(screen.getByText('Sign-in did not work. Try again.')).toBeTruthy()
  })

  it('does not call the factions a player is offered a hand', async () => {
    renderAt('/')
    await screen.findByRole('heading', { name: 'Choose from a selection' })
    expect(document.body.textContent).not.toMatch(/\bhands?\b/i)
  })

  it('describes what this build does, and nothing it does not do yet', async () => {
    renderAt('/')
    for (const heading of ['More of the day for playing', 'In each player’s own time', 'Nothing for players to set up', 'Ban and rank', 'Choose from a selection', 'Seats, colours and speaker']) {
      expect(screen.getByRole('heading', { name: heading })).toBeTruthy()
    }
    expect(screen.getByText('Factions')).toBeTruthy()
    expect(screen.queryByText(/Milty|On game day|After the game|shared screen/i)).toBeNull()
    expect(await screen.findByRole('list', { name: 'Seats' })).toBeTruthy()
    expect(screen.getByText(/or be decided at the table\./)).toBeTruthy()
    expect(screen.getByText('Boards for 3 to 9 players and a map builder, which anyone can use without signing in')).toBeTruthy()
    expect(screen.getByText('Every faction links to a reference for its abilities, units and technology')).toBeTruthy()
  })
})
