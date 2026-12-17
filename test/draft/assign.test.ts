import { describe, expect, it } from 'vitest'
import { assignColours, assignFactions, type Entrant } from '../../worker/draft/assign.ts'
import { shuffle } from '../../worker/draft/model.ts'
import { catalogue, seeded, unshuffled } from './fixtures.ts'

const entrant = (id: string, ranking: string[], banned = false, joinedAfterBans = false): Entrant => ({
  id,
  ranking,
  banned,
  joinedAfterBans,
})
const factions = (list: { id: string; factionId: string | null }[]) =>
  Object.fromEntries(list.map((r) => [r.id, r.factionId]))

describe('assignFactions', () => {
  it('puts players who did not ban ahead of those who did', () => {
    const result = assignFactions(
      [
        entrant('ana', ['sol', 'letnev'], true),
        entrant('cy', ['hacan', 'winnu']),
        entrant('ben', ['hacan', 'sol']),
      ],
      unshuffled,
    )
    expect(factions(result)).toEqual({ cy: 'hacan', ben: 'sol', ana: 'letnev' })
    expect(result.map((r) => [r.id, r.drawPosition, r.priorityPosition, r.rankReceived])).toEqual([
      ['cy', 2, 1, 1],
      ['ben', 3, 2, 2],
      ['ana', 1, 3, 2],
    ])
  })

  it('puts players who joined after the bans last', () => {
    const result = assignFactions(
      [entrant('late', ['a'], false, true), entrant('banner', ['a'], true), entrant('other', ['b'])],
      unshuffled,
    )
    expect(result.map((r) => r.id)).toEqual(['other', 'banner', 'late'])
    expect(factions(result)).toEqual({ other: 'b', banner: 'a', late: null })
  })

  it('never rewards a dishonest ranking', () => {
    const names = ['a', 'b', 'c', 'd', 'e', 'f']
    for (let seed = 1; seed <= 300; seed++) {
      const chance = seeded(seed)
      const entrants = Array.from({ length: 5 }, (_, i) =>
        entrant(`p${i}`, shuffle(names, chance).slice(0, 4), chance.int(2) === 0),
      )
      const honest = entrants[0]!.ranking
      const rankOf = (list: Entrant[]) => {
        const got = factions(assignFactions(list, seeded(seed)))['p0']
        const index = got ? honest.indexOf(got) : -1
        return index === -1 ? Infinity : index
      }
      const best = rankOf(entrants)
      for (let i = 0; i < 20; i++) {
        const lie = { ...entrants[0]!, ranking: shuffle(names, chance).slice(0, 4) }
        expect(rankOf([lie, ...entrants.slice(1)])).toBeGreaterThanOrEqual(best)
      }
    }
  })

  it('never gives a faction twice', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const chance = seeded(seed)
      const list = Array.from({ length: 9 }, (_, i) => entrant(`p${i}`, shuffle(['a', 'b', 'c', 'd', 'e'], chance)))
      const given = assignFactions(list, chance).flatMap((r) => r.factionId ?? [])
      expect(new Set(given).size).toBe(given.length)
      expect(given).toHaveLength(5)
    }
  })
})

describe('assignColours', () => {
  const all = ['red', 'blue', 'green', 'black']
  const who = (id: string, seat: number, factionId: string, ranking: string[] = []) => ({ id, seat, factionId, ranking })

  it('settles first colours by seat before second colours', () => {
    const result = assignColours(
      'faction',
      [who('a', 3, 'base-4'), who('b', 1, 'base-5'), who('c', 2, 'base-1')],
      all,
      catalogue,
      unshuffled,
    )
    expect(Object.fromEntries(result)).toEqual({ b: 'red', c: 'green', a: 'black' })
  })

  it('gives players their choices in priority order, then falls back to faction colours', () => {
    const result = assignColours(
      'players',
      [who('a', 3, 'base-4', ['green', 'red']), who('b', 1, 'base-5', ['green']), who('c', 2, 'base-1')],
      all,
      catalogue,
      unshuffled,
    )
    expect(result.get('a')).toBe('green')
    expect(result.get('b')).toBe('red')
    expect(['blue', 'black']).toContain(result.get('c'))
  })

  it.each(['faction', 'players', 'random'] as const)('gives nine players nine different colours (%s)', (mode) => {
    const nine = catalogue.colours.map((c) => c.id)
    const result = assignColours(mode, nine.map((_, i) => who(`p${i}`, i + 1, `ds-${i + 1}`)), nine, catalogue, seeded(3))
    expect(new Set(result.values()).size).toBe(9)
  })
})
