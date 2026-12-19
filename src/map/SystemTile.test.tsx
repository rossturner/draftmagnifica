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

it('leaves the names off at map size', () => {
  renderUi(<SystemTile id="27" size="map" />)
  expect(drawing('System 27: New Albion, Starpoint').textContent).not.toContain('NEW ALBION')
})

it('names what a tile without planets holds', () => {
  renderUi(<><SystemTile id="39" /><SystemTile id="46" /><SystemTile id="83A" /><SystemTile id="41" /></>)
  expect(drawing('System 39: alpha wormhole')).toBeTruthy()
  expect(drawing('System 46: empty space')).toBeTruthy()
  expect(drawing('Hyperlane 83A')).toBeTruthy()
  expect(drawing('System 41: gravity rift')).toBeTruthy()
})

it('draws nothing for a number that is not a tile', () => {
  renderUi(<SystemTile id="9999" />)
  expect(document.querySelector('svg')).toBeNull()
  expect(screen.queryByRole('img')).toBeNull()
})
