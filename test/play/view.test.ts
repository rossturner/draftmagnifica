import { describe, expect, it } from 'vitest'
import { viewPlay, viewScreen } from '../../worker/play/view.ts'
import { act, readyToPlay, seat, started } from './support.ts'

describe('what the state of play shows', () => {
  it('never names the organiser and sends the shared screen no history', () => {
    const begun = started()
    const game = act(begun, { kind: 'speaker', playerId: seat(begun, 1) })
    expect(viewPlay(game)!.history.every((h) => h.recordedByName === null && h.byOrganiser)).toBe(true)
    const screen = viewScreen(game)
    expect(screen.play).not.toHaveProperty('history')
    expect(JSON.stringify(screen)).not.toMatch(/note|linkVersion|ranking|dealt|hands/)
  })

  it('sends no factions or colours to the shared screen before the game starts', () => {
    const screen = viewScreen(readyToPlay())
    expect(screen.started).toBe(false)
    expect(screen.players.every((p) => p.factionId === null && p.colourId === null)).toBe(true)
    expect(viewScreen(started()).players.every((p) => p.factionId !== null)).toBe(true)
  })
})
