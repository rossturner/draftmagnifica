import { expect, it } from 'vitest'
import { homeTileOf } from '../../worker/map/build.ts'
import { boardBySlug } from '../../worker/map/boards.ts'
import { setSpace } from '../../worker/map/reshape.ts'
import { starting, usualOptions, writeSaved } from '../../worker/map/link.ts'
import { names, player, view } from '../test/fixtures.ts'
import { playerColours } from '../theme.ts'
import { gameMap, recordOf, withPlayersHomes } from './gameMap.ts'

it('records who placed each system, and forgets them once the organiser changes it', () => {
  const placement = (key: string, tile: string, seat: number, how: object = {}) => ({ key, tile, playerId: `p${seat}`, name: names[seat - 1]!, automatic: false, byOrganiser: false, extra: false, ...how })
  const start = starting(boardBySlug.get('6-standard')!)
  const tiles: Record<string, string> = { '0,-1': '25', '1,-1': '26', '1,0': '27', '0,1': '28', '-1,1': '29' }
  const game = view({
    stage: 'ready',
    systemMode: 'players',
    players: names.map((name, i) => player(`p${i + 1}`, name, { seat: i + 1 })),
    map: { ...view().map, link: writeSaved({ ...start, locked: [], options: usualOptions(start.map), map: { ...start.map, tiles } }) },
    build: {
      position: 5, total: 5, turn: null, next: [], hand: null, passing: null, canUndo: false,
      placements: [
        placement('0,-1', '25', 1, { extra: true }),
        placement('1,-1', '26', 2),
        placement('1,0', '27', 3, { byOrganiser: true }),
        placement('0,1', '28', 4, { automatic: true }),
        placement('-1,1', '30', 5),
      ],
    },
  })
  expect(gameMap(game)!.placers).toEqual({ '0,-1': 0, '1,-1': 1, '1,0': 2, '0,1': 3 })
  const record = (key: string) => recordOf(game, key, tiles[key])
  expect(Object.keys(tiles).map((key) => [record(key)!.how, record(key)!.placement.name])).toEqual([['extra', 'Hannah'], ['placed', 'Marcus'], ['organiser', 'Priya'], ['automatic', 'Rachel'], ['changed', 'Thomas']])
  expect(record('-1,0')).toBeUndefined()
})

it('gives a seat its player’s colour, and every other seat a colour nobody has', () => {
  const chosen = ['blue', null, null, 'red', 'green', 'black']
  const game = view({
    players: names.map((name, i) => player(`p${i + 1}`, name, {
      seat: i + 1,
      result: chosen[i] ? { factionId: null, colourId: chosen[i], kingId: null, homeId: null, rankReceived: null, drawPosition: null, priorityPosition: null, byOrganiser: false } : null,
    })),
  })
  expect(gameMap(game)!.seats.map((seat) => seat.colour)).toEqual(['blue', 'purple', 'yellow', 'red', 'green', 'black'].map((id) => playerColours[id]))
})

it('gives a home added to the map its player’s home system, and moves the others along by seat', () => {
  const factions = ['arborec', 'winnu', 'nomad', 'empyrean', 'nekro-virus', 'argent-flight', 'barony-of-letnev']
  const game = view({
    players: [...names, 'Daniel'].map((name, i) => player(`p${i + 1}`, name, {
      seat: i + 1,
      result: { factionId: factions[i]!, colourId: null, kingId: null, homeId: null, rankReceived: null, drawPosition: null, priorityPosition: null, byOrganiser: false },
    })),
  })
  const tileIn = (seat: number) => homeTileOf(factions[seat]!)
  const opened = gameMap(game)!.map
  expect(Object.values(opened.homes)).toEqual([0, 1, 2, 3, 4, 5].map(tileIn))
  const added = withPlayersHomes(game, setSpace(opened, { q: 1, r: -3 }, { kind: 'home' }))
  expect(Object.values(added.homes)).toEqual([0, 1, 2, 3, 4, 5, 6].map(tileIn))
})
