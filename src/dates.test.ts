import { describe, expect, it } from 'vitest'
import { daysToGo, formatDate } from './dates.ts'

describe('dates', () => {
  it('writes an exact date, a month, or neither', () => {
    expect(formatDate('2027-01-16')).toBe('Saturday 16 January 2027')
    expect(formatDate('2027-03')).toBe('March 2027')
    expect(formatDate(null)).toBeNull()
  })

  it('counts the days to an exact date that has not passed', () => {
    const today = new Date(2026, 11, 18, 15, 30)
    expect(daysToGo('2027-01-16', today)).toBe(29)
    expect(daysToGo('2026-12-18', today)).toBe(0)
    expect(daysToGo('2026-12-17', today)).toBeNull()
    expect(daysToGo('2027-01', today)).toBeNull()
    expect(daysToGo(null, today)).toBeNull()
  })
})
