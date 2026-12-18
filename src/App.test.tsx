import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { refuse, renderAt } from './test/render.tsx'

describe('every page', () => {
  it('carries the site’s name, the rules link and the footer', () => {
    renderAt('/privacy')
    expect(screen.getByRole('link', { name: 'Draft Magnifica' }).getAttribute('href')).toBe('/')
    const rules = screen.getByRole('link', { name: 'Rules' })
    expect(rules.getAttribute('href')).toBe('https://scottmk.github.io/ti4-reference/rules-summary')
    expect(rules.getAttribute('target')).toBe('_blank')
    expect(rules.getAttribute('rel')).toBe('noreferrer')
    const references = screen.getByRole('link', { name: 'Rules references' })
    expect(references.getAttribute('href')).toBe('https://scottmk.github.io/ti4-reference/rules-summary')
    expect(references.getAttribute('target')).toBe('_blank')
    expect(references.getAttribute('rel')).toBe('noreferrer')
    expect(screen.getByText('Draft Magnifica is a fan project and is not affiliated with Fantasy Flight Games.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Privacy' }).getAttribute('href')).toBe('/privacy')
    expect(screen.getByRole('link', { name: 'Terms' }).getAttribute('href')).toBe('/terms')
  })

  it('offers sign-in to someone who is not signed in', async () => {
    renderAt('/terms')
    expect(screen.queryByRole('link', { name: 'Sign in with Google' })).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in' }))
    expect((await screen.findByRole('link', { name: 'Sign in with Google' })).getAttribute('href')).toBe('/api/auth/google/start')
    expect(screen.getByRole('link', { name: 'Sign in with Discord' }).getAttribute('href')).toBe('/api/auth/discord/start')
    expect(screen.queryByRole('link', { name: 'My games' })).toBeNull()
  })

  it('offers sign-in when the sign-in check fails', async () => {
    renderAt('/terms', { 'GET /api/auth/me': refuse(500, 'Failed.') })
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy()
  })

  it('shows a signed-in organiser their name and a way to their games', async () => {
    renderAt('/terms', { 'GET /api/auth/me': { organiser: { displayName: 'Rachel' } } })
    expect((await screen.findByRole('link', { name: 'Rachel' })).getAttribute('href')).toBe('/account')
    expect(screen.getByRole('link', { name: 'My games' }).getAttribute('href')).toBe('/games')
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull()
  })
})

describe('the static pages', () => {
  it('says what is stored and how to remove it', () => {
    renderAt('/privacy')
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy' })).toBeTruthy()
    expect(screen.getByText(/only to send you emails about your games/)).toBeTruthy()
    expect(screen.getByText(/never sends marketing emails/)).toBeTruthy()
    expect(screen.getByText(/Delete my account/)).toBeTruthy()
  })

  it('says the site is a fan project offered as it is', () => {
    renderAt('/terms')
    expect(screen.getByRole('heading', { level: 1, name: 'Terms of use' })).toBeTruthy()
    expect(screen.getByText(/not affiliated with Fantasy Flight Games\. Twilight Imperium/)).toBeTruthy()
  })

  it('says when a page does not exist and links home', () => {
    renderAt('/nowhere')
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Go to the homepage' }).getAttribute('href')).toBe('/')
  })
})
