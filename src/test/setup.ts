import { cleanup, configure } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

window.scrollTo = () => {}

configure({ asyncUtilTimeout: 5000 })

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
