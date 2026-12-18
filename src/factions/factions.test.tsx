import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { iconSources } from '../../scripts/faction-icon-sources.ts'
import sql from '../../migrations/0002_reference_data.sql?raw'
import { catalogue } from '../test/fixtures.ts'
import { renderUi } from '../test/render.tsx'
import { FactionIcon } from './FactionIcon.tsx'
import { factionIcon, factionLinks } from './links.ts'
import { inSentence, shortName } from './names.ts'

describe('faction data', () => {
  const files = Object.keys(import.meta.glob('../../public/factions/*.png'))
  const ids = [...sql.matchAll(/\('([a-z0-9-]+)', '(?:[^']|'')*', '(?:base|pok|te|ds)'\)/g)].map((m) => m[1]!)

  it('has a reference page and an icon for every faction in the catalogue, and no others', () => {
    expect(ids).toHaveLength(63)
    expect(Object.keys(factionLinks).sort()).toEqual([...ids].sort())
    expect(Object.keys(iconSources).sort()).toEqual([...ids].sort())
    for (const id of ids) {
      expect(factionLinks[id]!.reference).toMatch(/^https:\/\/scottmk\.github\.io\/ti4-reference\/factions\/(base|pok|te|ds)\/[a-z0-9]+\/$/)
      expect(files, id).toContain(`../../public${factionIcon(id)}`)
    }
  })

  it('writes a faction’s name for a list and for the middle of a sentence', () => {
    expect(shortName('The Federation of Sol')).toBe('Federation of Sol')
    expect(shortName('Last Bastion')).toBe('Last Bastion')
    expect(inSentence('The Federation of Sol')).toBe('the Federation of Sol')
    expect(inSentence('Sardakk N’orr')).toBe('Sardakk N’orr')
  })

  it('treats both names of a double-barrelled faction alike', () => {
    expect(shortName('The Firmament / The Obsidian')).toBe('Firmament / Obsidian')
    expect(inSentence('The Firmament / The Obsidian')).toBe('the Firmament / the Obsidian')
  })
})

describe('a faction’s icon', () => {
  it('opens the faction’s information with a link to its reference page', async () => {
    const { user } = renderUi(<FactionIcon factionId="federation-of-sol" />)
    await user.click(await screen.findByRole('button', { name: 'About the Federation of Sol' }))
    const panel = screen.getByRole('dialog', { name: 'The Federation of Sol' })
    expect(within(panel).getByText('Base game')).toBeTruthy()
    const link = within(panel).getByRole('link', { name: /Abilities, units and technology/ })
    expect(link.getAttribute('href')).toBe('https://scottmk.github.io/ti4-reference/factions/base/sol/')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(within(panel).queryByRole('link', { name: /Wiki/ })).toBeNull()
  })

  it('opens from the keyboard', async () => {
    const { user } = renderUi(<FactionIcon factionId="nomad" />)
    ;(await screen.findByRole('button', { name: 'About the Nomad' })).focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('dialog', { name: 'The Nomad' })).toBeTruthy()
  })

  it('leaves the control beside it alone', async () => {
    const chosen = vi.fn()
    const { user } = renderUi(
      <div>
        <FactionIcon factionId="nomad" />
        <button type="button" onClick={chosen}>
          Choose the Nomad
        </button>
      </div>,
    )
    await user.click(await screen.findByRole('button', { name: 'About the Nomad' }))
    expect(chosen).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog', { name: 'The Nomad' })).toBeTruthy()
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Choose the Nomad' }))
    expect(chosen).toHaveBeenCalledTimes(1)
  })

  it('does not name the faction by its identifier before the catalogue has loaded', async () => {
    let load: (value: unknown) => void = () => {}
    renderUi(<FactionIcon factionId="nomad" />, { 'GET /api/catalogue': () => new Promise((resolve) => (load = resolve)) })
    expect(screen.getByRole('button', { name: 'About this faction' })).toBeTruthy()
    load(catalogue)
    expect(await screen.findByRole('button', { name: 'About the Nomad' })).toBeTruthy()
  })

  it('does not open later on its own when it was selected before the catalogue loaded', async () => {
    let load: (value: unknown) => void = () => {}
    const { user } = renderUi(<FactionIcon factionId="nomad" />, {
      'GET /api/catalogue': () => new Promise((resolve) => (load = resolve)),
    })
    await user.click(screen.getByRole('button', { name: 'About this faction' }))
    load(catalogue)
    await screen.findByRole('button', { name: 'About the Nomad' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens from the Space key without reaching the control around it', async () => {
    const outer = vi.fn()
    const { user } = renderUi(
      <div onKeyDown={outer}>
        <FactionIcon factionId="nomad" />
      </div>,
    )
    ;(await screen.findByRole('button', { name: 'About the Nomad' })).focus()
    await user.keyboard(' ')
    expect(screen.getByRole('dialog', { name: 'The Nomad' })).toBeTruthy()
    expect(outer).not.toHaveBeenCalled()
  })

  it('lets other keys reach the control around it', async () => {
    const outer = vi.fn()
    const { user } = renderUi(
      <div onKeyDown={outer}>
        <FactionIcon factionId="nomad" />
      </div>,
    )
    ;(await screen.findByRole('button', { name: 'About the Nomad' })).focus()
    await user.keyboard('{ArrowDown}')
    expect(outer).toHaveBeenCalledTimes(1)
  })

  it('shows the icon from the site itself', async () => {
    renderUi(<FactionIcon factionId="nomad" size={40} />)
    const image = (await screen.findByRole('button', { name: 'About the Nomad' })).querySelector('img')!
    expect(image.getAttribute('src')).toBe('/factions/nomad.png')
    expect(image.getAttribute('width')).toBe('40')
  })
})
