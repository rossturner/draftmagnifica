import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderAt } from './test/render.tsx'

describe('every page', () => {
  it('shows a signed-in organiser their name and a way to their games', async () => {
    renderAt('/terms', { 'GET /api/auth/me': { organiser: { displayName: 'Rachel' } } })
    expect((await screen.findByRole('link', { name: 'Rachel' })).getAttribute('href')).toBe('/account')
    expect(screen.getByRole('link', { name: 'My games' }).getAttribute('href')).toBe('/games')
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull()
  })
})

describe('the static pages', () => {
  it('says when a page does not exist and links home', () => {
    renderAt('/nowhere')
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Go to the homepage' }).getAttribute('href')).toBe('/')
  })
})
