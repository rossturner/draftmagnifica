import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { readMap } from '../../worker/map/strings.ts'
import { usualWeights } from '../../worker/map/value.ts'
import { useBalance } from './useBalance.ts'
import { type Working, useMapEditor, working } from './useMapEditor.ts'

const open = (text: string): Working => working({ map: readMap(text)!.map, expansions: ['pok'], weights: usualWeights })
const wait = (ms: number) => act(() => new Promise<void>((done) => setTimeout(done, ms)))
const text = '65 28 29 H0 30 H1'

const together = (first: Working) =>
  renderHook(() => {
    const editor = useMapEditor(() => ({ now: first, past: [] }), false)
    const balance = useBalance(editor.now, editor.rev, editor.change, editor.amend)
    return { editor, balance }
  })

it('stops for good when Undo is pressed while it runs', async () => {
  const first = open(text)
  const { result } = together(first)
  act(() => result.current.balance.toggle())
  await wait(80)
  expect(result.current.editor.now).not.toBe(first)
  act(() => result.current.editor.undo())
  expect(result.current.editor.now).toBe(first)
  expect(result.current.balance.running).toBe(false)
  await wait(100)
  expect(result.current.editor.now).toBe(first)
})

it('stays stopped when Undo follows an import made while it runs', async () => {
  const first = open(text)
  const { result } = together(first)
  act(() => result.current.balance.toggle())
  act(() => result.current.editor.change(() => open('27 28 29 H0 30 H1')))
  expect(result.current.balance.running).toBe(false)
  act(() => result.current.editor.undo())
  expect(result.current.editor.now).toBe(first)
  await wait(100)
  expect(result.current.editor.now).toBe(first)
})
