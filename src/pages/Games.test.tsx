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
  method: 'ban_rank',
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

  it('labels a game the organiser is assigning factions in', async () => {
    renderAt('/games', {
      ...signedIn,
      'GET /api/games': { games: [{ ...listed('g1', 'Solstice Showdown', 'picking', null, 6, 2), method: 'assigned' }] },
    })
    expect(await screen.findByText('Assign factions')).toBeTruthy()
    expect(screen.getByText('2 of 6 players have a faction')).toBeTruthy()
    expect(screen.queryByText('Choose your faction')).toBeNull()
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
