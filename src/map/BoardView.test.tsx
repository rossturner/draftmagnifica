import { cleanup, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { boardBySlug } from '../../worker/map/boards.ts'
import { spaceKey } from '../../worker/map/spaces.ts'
import { tileById } from '../../worker/map/tiles.ts'
import { copy } from '../copy.ts'
import { renderUi } from '../test/render.tsx'
import { BoardView, type BoardViewProps } from './BoardView.tsx'
import { middle } from './scene.ts'

const spaces = boardBySlug.get('6-standard')!.spaces
const factionTiles = [...tileById.values()].filter((t) => t.faction && t.type === 'green').map((t) => t.id)

const labelsAndNumbers = (props: Partial<BoardViewProps>) => {
  renderUi(<BoardView map={{ spaces, tiles: {}, homes: {}, ...props.map }} expansions={[]} colouring="rex" onSelect={() => {}} {...props} />)
  const texts = [...screen.getByRole('group', { name: copy.map.board }).querySelectorAll('text')].map((t) => {
    const [dx, dy] = (t.parentElement?.getAttribute('transform')?.match(/translate\((\S+) (\S+)\)/) ?? []).slice(1).map(Number)
    return { text: t.textContent!, x: Number(t.getAttribute('x') ?? 0) + (dx ?? 0), y: Number(t.getAttribute('y')) + (dy ?? 0), size: Number(t.getAttribute('font-size')) }
  })
  return spaces.flatMap((space) => {
    if (space.kind !== 'home') return []
    const [cx, cy] = middle(space)
    const here = texts.filter((t) => Math.abs(t.x - cx) < 100 && Math.abs(t.y - cy) < 86)
    const label = here.find((t) => t.text === copy.map.seat(space.seat + 1))
    const number = here.find((t) => /^\d+$/.test(t.text))
    return label && number ? [{ seat: space.seat, label, number, cx, cy }] : []
  })
}

it('draws a move count and the seat label of an empty home apart, both inside the hexagon', () => {
  const found = labelsAndNumbers({})
  expect(found.length).toBe(6)
  for (const { label, number, cy } of found) {
    expect(number.y - label.y).toBeGreaterThanOrEqual(40)
    expect(label.y - label.size * 0.75).toBeGreaterThan(cy - 86)
    expect(number.y).toBeLessThan(cy + 86)
  }
})

it('draws a move count and the seat label of a home with its tile apart', () => {
  const homes = Object.fromEntries(spaces.flatMap((s) => (s.kind === 'home' ? [[s.seat, factionTiles[s.seat]!] as const] : [])))
  const found = labelsAndNumbers({ map: { spaces, tiles: {}, homes } })
  expect(found.length).toBe(6)
  for (const { label, number } of found) {
    expect(label.y).toBeLessThan(number.y - number.size * 0.72 + 1)
    expect(Math.abs(number.x - label.x)).toBeLessThan(100)
  }
})

it('keeps them apart when the moves are counted from the selected space', () => {
  const found = labelsAndNumbers({ colouring: 'selected', selected: spaceKey(spaces.find((s) => s.kind === 'rex')!) })
  expect(found.length).toBe(6)
  for (const { label, number } of found) expect(number.y - label.y).toBeGreaterThanOrEqual(40)
})

const nine = boardBySlug.get('9-six-each')!.spaces

it('draws seat labels larger when the board is zoomed out, on an empty home and on a home with its tile', () => {
  const empty = labelsAndNumbers({})
  for (const { label } of empty) expect(label.size).toBeGreaterThanOrEqual(40)
  cleanup()
  const homes = Object.fromEntries(spaces.flatMap((s) => (s.kind === 'home' ? [[s.seat, factionTiles[s.seat]!] as const] : [])))
  for (const { label } of labelsAndNumbers({ map: { spaces, tiles: {}, homes } })) expect(label.size).toBeGreaterThanOrEqual(34)
})

it('draws the numbers of a space shared by three seats as large as fits in the tile', () => {
  const numberAt = (tiles: Record<string, string>, key: string) => {
    renderUi(<BoardView map={{ spaces: nine, tiles, homes: {} }} expansions={[]} colouring="home" onSelect={() => {}} />)
    const [cx, cy] = middle(nine.find((s) => spaceKey(s) === key)!)
    const found = [...screen.getByRole('group', { name: copy.map.board }).querySelectorAll('text')].find((t) => t.textContent === '3 4 5' && Math.abs(Number(t.getAttribute('x')) - cx) < 100 && Math.abs(Number(t.getAttribute('y')) - cy) < 86)
    return Number(found!.getAttribute('font-size'))
  }
  expect(numberAt({}, '1,0')).toBeGreaterThanOrEqual(48)
  cleanup()
  expect(numberAt({ '1,0': '27' }, '1,0')).toBeGreaterThanOrEqual(34)
})
