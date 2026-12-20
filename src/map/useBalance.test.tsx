import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { readMap } from '../../worker/map/strings.ts'
import { usualWeights } from '../../worker/map/value.ts'
import { useBalance } from './useBalance.ts'
import { type Working, working } from './useMapEditor.ts'

const open = (text: string): Working => working({ map: readMap(text)!.map, expansions: ['pok'], weights: usualWeights })
const wait = (ms: number) => act(() => new Promise<void>((done) => setTimeout(done, ms)))
const text = '65 28 29 H0 30 H1'

it('records its first swap as a step and stops when nothing more helps', async () => {
  const first = open(text)
  const change = vi.fn()
  const { result, rerender } = renderHook(({ now, rev }) => useBalance(now, rev, change, vi.fn()), { initialProps: { now: first, rev: 0 } })
  act(() => result.current.toggle())
  await wait(80)
  expect(change).toHaveBeenCalledTimes(1)
  rerender({ now: change.mock.calls[0]![0](first) as Working, rev: 1 })
  expect(result.current.running).toBe(true)
  await wait(80)
  expect(result.current.running).toBe(false)
})

it('stops when anything else changes the map, and stays stopped when Undo returns to the map it began on', async () => {
  const first = open(text)
  const change = vi.fn()
  const amend = vi.fn()
  const { result, rerender } = renderHook(({ now, rev }) => useBalance(now, rev, change, amend), { initialProps: { now: first, rev: 0 } })
  act(() => result.current.toggle())
  expect(result.current.running).toBe(true)
  rerender({ now: open(text), rev: 1 })
  expect(result.current.running).toBe(false)
  rerender({ now: first, rev: 2 })
  expect(result.current.running).toBe(false)
  await wait(100)
  expect(change).not.toHaveBeenCalled()
  expect(amend).not.toHaveBeenCalled()
})
