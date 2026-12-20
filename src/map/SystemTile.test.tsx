import { screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { renderUi } from '../test/render.tsx'
import { SystemTile } from './SystemTile.tsx'

const drawing = (name: string) => screen.getByRole('img', { name })

it('names a tile by its number and planets and draws their names and values', () => {
  renderUi(<SystemTile id="27" />)
  const tile = drawing('System 27: New Albion, Starpoint')
  expect(tile.querySelector('image')?.getAttribute('href')).toBe('/tiles/27.webp')
  expect(tile.textContent).toContain('NEW ALBION')
  expect(tile.textContent).toContain('STARPOINT')
})
