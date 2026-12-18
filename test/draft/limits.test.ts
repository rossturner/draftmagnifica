import { describe, expect, it } from 'vitest'
import { availableColours, checkSettings, factionPool, maxPlayers, maxSetSize, minimumRanking } from '../../worker/draft/limits.ts'
import { catalogue, settings } from './fixtures.ts'

describe('limits', () => {
  it.each([
    [[], 6],
    [['te'], 6],
    [['pok'], 8],
    [['pok', 'ds'], 8],
    [['pok', 'te'], 9],
  ])('allows the right number of players with %j', (expansions, max) => {
    expect(maxPlayers(expansions)).toBe(max)
    expect(() => checkSettings({ ...settings, expansionIds: expansions }, max, catalogue)).not.toThrow()
    expect(() => checkSettings({ ...settings, expansionIds: expansions }, max + 1, catalogue)).toThrow(/up to/)
    expect(() => checkSettings({ ...settings, expansionIds: expansions }, 2, catalogue)).toThrow(/at least 3/)
  })

  it('offers every faction from the chosen expansions', () => {
    expect(factionPool([], catalogue)).toHaveLength(17)
    expect(factionPool(['pok', 'te', 'ds'], catalogue)).toHaveLength(63)
  })

  it('needs Prophecy of Kings for Discordant Stars', () => {
    expect(() => checkSettings({ ...settings, expansionIds: ['ds'] }, 4, catalogue)).toThrow(
      'Discordant Stars needs Prophecy of Kings.',
    )
  })

  it('rejects the base game and unknown ids as expansions', () => {
    expect(() => checkSettings({ ...settings, expansionIds: ['base'] }, 4, catalogue)).toThrow('That expansion is not available.')
    expect(() => checkSettings({ ...settings, expansionIds: ['codex'] }, 4, catalogue)).toThrow('That expansion is not available.')
  })

  it('limits set size by factions and players', () => {
    expect(maxSetSize([], 6, catalogue)).toBe(2)
    const dealt = { ...settings, method: 'dealt_sets' as const, setsVisible: true }
    expect(() => checkSettings({ ...dealt, setSize: 2 }, 6, catalogue)).not.toThrow()
    expect(() => checkSettings({ ...dealt, setSize: 3 }, 6, catalogue)).toThrow('dealt 2 to 2')
    expect(() => checkSettings({ ...dealt, setSize: 1 }, 6, catalogue)).toThrow('dealt 2 to 2')
  })

  it('does not let the speaker be chosen by draft when players choose from a hand', () => {
    const dealt = { ...settings, method: 'dealt_sets' as const, setSize: 2, setsVisible: true }
    expect(() => checkSettings({ ...dealt, speakerMode: 'draft' }, 4, catalogue)).toThrow(
      'The "Choose from a hand" method has no ranking, so the speaker cannot be the player who got their lowest choice.',
    )
  })

  it('names the method the page labels when hand settings are used with another method', () => {
    expect(() => checkSettings({ ...settings, setSize: 3 }, 4, catalogue)).toThrow(
      'The number of factions dealt and whether hands are visible apply only to the "Choose from a hand" method.',
    )
  })

  it('asks for 3 factions with 3 players and 4 with more', () => {
    expect([3, 4, 9].map(minimumRanking)).toEqual([3, 4, 4])
  })

  it('always has a colour for every player', () => {
    expect(availableColours([], 6, catalogue)).toHaveLength(6)
    expect(availableColours(['pok'], 8, catalogue)).toHaveLength(8)
    expect(availableColours(['pok', 'te'], 8, catalogue)).not.toContain('grey')
    expect(availableColours(['pok', 'te'], 9, catalogue)).toHaveLength(9)
  })
})
