import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useSelection } from './useSelection.ts'

it('ends a started swap with any change, and an Undo after it does not bring it back', () => {
  const { result, rerender } = renderHook(({ rev }) => useSelection(rev, () => true), { initialProps: { rev: 0 } })
  act(() => result.current.select('0,-1'))
  act(() => result.current.startSwap())
  expect(result.current.swapFrom).toBe('0,-1')
  rerender({ rev: 1 })
  expect(result.current.swapFrom).toBeNull()
  rerender({ rev: 2 })
  expect(result.current.swapFrom).toBeNull()
})
