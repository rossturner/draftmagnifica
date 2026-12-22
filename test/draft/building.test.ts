import { describe, expect, it } from 'vitest'
import { type Actor, addPlayer, removePlayer, replacePlayer, restartDraft, setSeats, setSpeaker, updateSettings } from '../../worker/draft/game.ts'
import { closeBuild, mapOf, placeSystem, restartBuild, savedOf, setMap, settleMap, turnOf, undoPlacement } from '../../worker/draft/map.ts'
import type { Game, Settings } from '../../worker/draft/model.ts'
import { handForTurn, viewGame } from '../../worker/draft/view.ts'
import { startPlay } from '../../worker/play/actions.ts'
import { boardBySlug } from '../../worker/map/boards.ts'
import { readSaved, type Saved, starting, startingLink, usualOptions, writeSaved } from '../../worker/map/link.ts'
import { as, catalogue, failure, newGame, organiser, seeded } from './support.ts'

const ready = (count: number, changes: Partial<Settings> = {}): Game => {
  const game = newGame(count, { systemMode: 'players', speakerMode: 'organiser', expansionIds: ['pok', 'te'], method: 'assigned', ...changes })
  const result = { colourId: null, kingId: null, homeId: null, rankReceived: null, drawPosition: null, priorityPosition: null, byOrganiser: true }
  return {
    ...game,
    stage: 'ready',
    speakerPlayerId: game.players[1]!.id,
    players: game.players.map((p, i) => ({ ...p, result: { ...result, factionId: `base-${i + 1}`, colourId: catalogue.colours[i]!.id } })),
  }
}
const building = (count: number, changes: Partial<Settings> = {}) => settleMap(ready(count, changes), seeded(3))
const placeOne = (game: Game, actor: Actor = as(turnOf(game)!.player.id)) => {
  const { position, offers } = turnOf(game)!
  return placeSystem(game, actor, { position, ...offers[0]! })
}
const finished = (game: Game) => {
  while (turnOf(game)) game = placeOne(game)
  return game
}
const undo = (game: Game, actor: Actor) => undoPlacement(game, actor, game.build!.placements.length)
const edited = (game: Game, change: (saved: Saved) => Saved = (saved) => saved) => {
  const { link } = viewGame(game, organiser, catalogue).map
  return setMap(game, { slug: null, link: writeSaved(change(readSaved(link)!)), openedFrom: link })
}
const choices = (game: Game) => game.build!.placements.filter((p) => !p.automatic).length

describe('starting', () => {
  it('waits while the map does not fit or there is no speaker', () => {
    const noSpeaker = { ...ready(6), speakerPlayerId: null }
    expect(settleMap(noSpeaker, seeded()).build).toBeNull()
    expect(viewGame(noSpeaker, organiser, catalogue).waitingFor).toBe('speaker')
    const small = setMap(ready(6), { slug: null, link: startingLink(boardBySlug.get('5-standard')!) })
    expect(settleMap(small, seeded()).build).toBeNull()
    expect(viewGame(small, organiser, catalogue).waitingFor).toBe('layout')
  })

  it('refuses a board layout with fewer systems than players', () => {
    const board = starting(boardBySlug.get('6-standard')!)
    const homes = board.map.spaces.filter((space) => space.kind !== 'system')
    const link = writeSaved({ ...board, map: { ...board.map, spaces: homes }, locked: [], options: usualOptions(board.map) })
    expect(failure(() => setMap(ready(6), { slug: null, link })).code).toBe('invalid')
  })

  it('starts with the speaker placing the extra systems', () => {
    const game = settleMap(setMap(ready(7), { slug: '7-standard', link: null }), seeded(3))
    expect(game.build!.extras).toHaveLength(5)
    expect(turnOf(game)).toMatchObject({ extra: true, player: { id: game.speakerPlayerId }, held: [game.build!.extras[0]] })
  })

  it('deals again when seats change before the first choice, and refuses after it', () => {
    const game = building(6)
    const order = [...game.players].reverse().map((p) => p.id)
    expect(setSeats(game, order).build).toBeNull()
    const placed = placeOne(game)
    expect(failure(() => setSeats(placed, order)).code).toBe('conflict')
    expect(failure(() => setSpeaker(placed, order[0]!)).code).toBe('conflict')
    expect(failure(() => setMap(placed, { slug: null, link: null })).code).toBe('conflict')
    expect(setSeats(restartBuild(placed), order).build).toBeNull()
  })
})

describe('placing', () => {
  it.each(['kept', 'passed'] as const)('fills the map with every system dealt when hands are %s', (handMode) => {
    const game = finished(building(6, { handMode }))
    expect(Object.keys(mapOf(game).tiles)).toHaveLength(30)
    expect(game.build!.placements.at(-1)!.automatic).toBe(true)
    expect(new Set(game.build!.placements.map((p) => p.tile)).size).toBe(30)
  })

  it('is for the player whose turn it is, or the organiser', () => {
    const game = building(6)
    const other = game.players.find((p) => p.id !== turnOf(game)!.player.id)!
    expect(failure(() => placeOne(game, as(other.id))).code).toBe('conflict')
    expect(placeOne(game, organiser).build!.placements[0]).toMatchObject({ byOrganiser: true, playerId: turnOf(game)!.player.id })
  })

  it('refuses a placement for a turn that has passed, or one the rules do not allow', () => {
    const game = building(6)
    const move = { position: 0, ...turnOf(game)!.offers[0]! }
    const placed = placeSystem(game, organiser, move)
    expect(failure(() => placeSystem(placed, organiser, move)).code).toBe('conflict')
    expect(failure(() => placeSystem(game, organiser, { ...move, key: '9,9' })).code).toBe('invalid')
  })
})

describe('taking back', () => {
  it('returns to the last real choice, including the choice that finished the map', () => {
    const game = finished(building(6))
    const last = game.build!.placements.findLast((p) => !p.automatic)!
    const back = undo(game, as(last.playerId))
    expect(choices(back)).toBe(choices(game) - 1)
    expect(turnOf(back)!.player.id).toBe(last.playerId)
  })

  it('is refused to anyone but that player and the organiser', () => {
    const game = placeOne(building(6))
    const other = game.players.find((p) => p.id !== game.build!.placements[0]!.playerId)!
    expect(failure(() => undo(game, as(other.id))).code).toBe('conflict')
    expect(undo(game, organiser).build!.placements).toEqual([])
  })

  it('is refused when a system has been placed since the page was opened', () => {
    const game = placeOne(building(6))
    const next = placeOne(game, organiser)
    expect(failure(() => undoPlacement(next, organiser, game.build!.placements.length)).code).toBe('conflict')
  })

  it('stops once the organiser has edited the finished map', () => {
    const begun = building(6)
    const game = finished(begun)
    const link = viewGame(game, organiser, catalogue).map.link
    const before = viewGame(begun, organiser, catalogue).map.link
    expect(failure(() => setMap(game, { slug: null, link: before, openedFrom: before })).code).toBe('conflict')
    expect(failure(() => setMap(game, { slug: null, link })).code).toBe('conflict')
    const closed = edited(game)
    expect(mapOf(closed).tiles).toEqual(mapOf(game).tiles)
    expect(closed.build!.placements).toBe(game.build!.placements)
    expect(closed.build!.closed).toBe(true)
    const different = startingLink(boardBySlug.get('5-standard')!)
    expect(failure(() => setMap(game, { slug: null, link: different })).code).toBe('conflict')
    expect(failure(() => undo(closed, organiser)).code).toBe('conflict')
  })

  it('keeps the placed systems once the game is in play', () => {
    const playing = startPlay(placeOne(building(6)), organiser, { speakerPlayerId: null, victoryPoints: 10 }, { requestId: 'start', at: '2027-01-16T12:00:00.000Z' })
    expect(failure(() => restartBuild(playing)).code).toBe('conflict')
  })

  it('refuses to take a placement back once the game is in play', () => {
    const playing = startPlay(finished(building(6)), organiser, { speakerPlayerId: null, victoryPoints: 10 }, { requestId: 'start', at: '2027-01-16T12:00:00.000Z' })
    expect(viewGame(playing, organiser, catalogue).build!.canUndo).toBe(false)
    expect(failure(() => undo(playing, organiser)).code).toBe('conflict')
    expect(failure(() => undo(playing, as(playing.build!.placements.findLast((p) => !p.automatic)!.playerId))).code).toBe('conflict')
  })

  it('lets the organiser edit a map that was closed before every system was placed', () => {
    const game = closeBuild(placeOne(building(6)))
    expect(mapOf(edited(game)).tiles).toEqual(mapOf(game).tiles)
  })

  it('does not keep locks from an edited finished map after a restart', () => {
    const closed = edited(finished(building(6)), (saved) => ({ ...saved, locked: [Object.keys(saved.map.tiles)[0]!] }))
    expect(savedOf(closed).locked).toHaveLength(1)
    expect(savedOf(restartBuild(closed)).locked).toEqual([])
  })
})

describe('players changing', () => {
  it('starts again when a player joins or leaves, and clears with the draft', () => {
    const game = finished(building(6, { speakerMode: 'organiser' }))
    expect(addPlayer(game, 'Late', catalogue, seeded()).build).toBeNull()
    const fewer = settleMap(removePlayer(game, game.players[5]!.id, catalogue, seeded()), seeded())
    expect(fewer.build!.placements).toEqual([])
    expect(fewer.build!.hands).toHaveLength(5)
    expect(restartDraft(game).build).toBeNull()
  })

  it('keeps the name of the player who placed a system when they are replaced', () => {
    const game = placeOne(building(6))
    const { playerId } = game.build!.placements[0]!
    const before = game.players.find((p) => p.id === playerId)!.name
    const names = (g: Game) => viewGame(g, organiser, catalogue).build!.placements.map((p) => p.name)
    expect(names(replacePlayer(game, playerId, 'Marcus'))).toEqual([before])
    const untouched = game.players.find((p) => p.id !== playerId)!.id
    expect(replacePlayer(game, untouched, 'Marcus').build).toBe(game.build)
  })
})

describe('clearing a finished map the organiser has edited', () => {
  const asOrganiser = (game: Game) => {
    const restarted = restartDraft(game)
    return updateSettings(restarted, { ...restarted, systemMode: 'organiser' }, catalogue, seeded())
  }

  it('follows the site’s layout again, so a game deals again when a player leaves', () => {
    const closed = edited(finished(building(6)))
    expect(viewGame(closed, organiser, catalogue).map.own).toBe(false)
    const fewer = settleMap(removePlayer(closed, closed.players[5]!.id, catalogue, seeded()), seeded())
    expect(fewer.map).toBeNull()
    expect(fewer.build!.hands).toHaveLength(5)
    expect(addPlayer(closed, 'Late', catalogue, seeded()).map).toBeNull()
    expect(restartBuild(closed).map).toBeNull()
  })

  it('brings none of the systems back, on the site’s layout or another', () => {
    expect(mapOf(asOrganiser(edited(finished(building(6))))).tiles).toEqual({})
    const board = starting(boardBySlug.get('6-standard')!)
    const spaces = board.map.spaces.filter((space) => space.kind !== 'system' || space.q !== 0 || space.r !== -1)
    const link = writeSaved({ ...board, map: { ...board.map, spaces }, locked: [], options: usualOptions(board.map) })
    const own = edited(finished(settleMap(setMap(ready(6), { slug: null, link }), seeded(3))))
    expect(viewGame(own, organiser, catalogue).map.own).toBe(true)
    expect(mapOf(asOrganiser(own))).toMatchObject({ spaces: mapOf(own).spaces, tiles: {} })
  })
})

describe('the next turns', () => {
  it.each([['passed', [false, false, true, false]], ['kept', [false, false, false, false]]] as const)('follow the order of play, with the hands passed after each loop, when hands are %s', (handMode, handovers) => {
    const game = placeOne(building(4, { handMode }))
    const [speaker, second, third, fourth] = [2, 3, 4, 1].map((seat) => game.players.find((p) => p.seat === seat)!.id)
    const { turn, next } = viewGame(game, organiser, catalogue).build!
    expect([speaker, turn!.playerId]).toEqual([game.speakerPlayerId, second])
    expect(next).toEqual([third, fourth, fourth, third].map((playerId, i) => ({ playerId, afterHandover: handovers[i] })))
  })
})

describe('hands', () => {
  it('are sent only to the player who holds them', () => {
    const game = building(6, { handMode: 'passed' })
    const turn = turnOf(game)!
    const holder = viewGame(game, as(turn.player.id), catalogue)
    expect(holder.build!.hand).toEqual(turn.held)
    const other = game.players.find((p) => p.id !== turn.player.id)!
    const unseen = turn.held[0]!
    for (const actor of [as(other.id), organiser, { organiser: true, playerId: other.id }]) {
      expect(JSON.stringify(viewGame(game, actor, catalogue))).not.toContain(`"${unseen}"`)
    }
    expect(handForTurn(game)).toEqual({ playerId: turn.player.id, position: 0, held: turn.held })
  })

  it('are passed to the player on the left, when there is anything left to pass', () => {
    const passing = (game: Game) => viewGame(game, organiser, catalogue).build!.passing
    const game = building(3, { handMode: 'passed' })
    expect(passing(game)).toEqual({ toPlayerId: game.players.find((p) => p.seat === 3)!.id })
    expect(passing(building(3))).toBeNull()
    const { build } = finished(game)
    const lastLoop = { ...game, build: { ...build!, placements: build!.placements.slice(0, -3) } }
    expect(turnOf(lastLoop)!.held).toHaveLength(1)
    expect(passing(lastLoop)).toBeNull()
  })
})
