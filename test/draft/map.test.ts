import { describe, expect, it } from 'vitest'
import { type Actor, addPlayer, removePlayer, restartDraft, startDraft, updateGame, updateSettings } from '../../worker/draft/game.ts'
import { mapOf, setMap, settleMap } from '../../worker/draft/map.ts'
import type { Game } from '../../worker/draft/model.ts'
import { viewGame } from '../../worker/draft/view.ts'
import { boardBySlug } from '../../worker/map/boards.ts'
import { usualWeights } from '../../worker/map/value.ts'
import { deal } from '../../worker/map/deal.ts'
import { readSaved, starting, usualOptions, writeSaved } from '../../worker/map/link.ts'
import { as, catalogue, failure, newGame, organiser, seeded } from './support.ts'

const full = (slug: string, locks = 0) => {
  const start = starting(boardBySlug.get(slug)!)
  const options = usualOptions(start.map)
  const map = deal(start.map, new Set(), { ...options, expansions: ['pok', 'te'] }, seeded()).map
  return writeSaved({ ...start, locked: Object.keys(map.tiles).slice(0, locks).sort(), options, map })
}
const seats = (game: Game) => mapOf(game).spaces.filter((s) => s.kind === 'home').length
const shown = (game: Game, actor: Actor = as(game.players[0]!.id)) => viewGame(game, actor, catalogue).map
const tilesIn = (link: string) => Object.keys(readSaved(link)!.map.tiles).length

describe('the board layout of a game', () => {
  it.each([
    [4, ['pok'], '4-standard'],
    [4, ['pok', 'te'], '4-hyperlanes'],
    [5, [], '5-standard'],
    [5, ['pok'], '5-hyperlanes'],
  ])('gives a game for %i with expansions %j and nothing stored %s', (count, expansionIds, slug) => {
    expect(mapOf(newGame(count, { expansionIds })).spaces).toBe(boardBySlug.get(slug)!.spaces)
  })

  it('keeps a chosen layout when the expansions change', () => {
    const change = (slug: string, before: string[], after: string[]) => {
      const chosen = setMap(newGame(5, { expansionIds: before }), { slug, link: null })
      return mapOf(updateSettings(chosen, { ...chosen, expansionIds: after }, catalogue, seeded())).spaces
    }
    expect(change('5-standard', [], ['pok'])).toBe(boardBySlug.get('5-standard')!.spaces)
    expect(change('5-hyperlanes', ['pok'], [])).toBe(boardBySlug.get('5-hyperlanes')!.spaces)
  })

  it('falls back to the default layout when the number of players changes, and keeps an own map', () => {
    const chosen = setMap(newGame(5, { expansionIds: ['pok'] }), { slug: '5-standard', link: null })
    expect(mapOf(chosen).spaces).toBe(boardBySlug.get('5-standard')!.spaces)
    const six = addPlayer(chosen, 'Late', catalogue, seeded())
    expect(mapOf(six).spaces).toBe(boardBySlug.get('6-standard')!.spaces)
    expect(shown(six).layoutSlug).toBeNull()
    expect(mapOf(removePlayer(six, six.players[5]!.id, catalogue, seeded())).spaces).toBe(boardBySlug.get('5-hyperlanes')!.spaces)
    const started = startDraft(chosen, catalogue, seeded())
    expect(shown(addPlayer(started, 'Late', catalogue, seeded())).layoutSlug).toBeNull()
    const form = { ...chosen, players: [...chosen.players.map(({ id, name }) => ({ id, name })), { id: null, name: 'Late' }] }
    expect(shown(updateGame(chosen, form, catalogue, seeded())).layoutSlug).toBeNull()
    expect(shown(updateGame(chosen, { ...form, layout: { slug: '6-standard', link: null } }, catalogue, seeded())).layoutSlug).toBe('6-standard')
    const own = setMap(newGame(5), { slug: null, link: full('5-standard') })
    const grown = addPlayer(own, 'Late', catalogue, seeded())
    expect(seats(grown)).toBe(5)
    expect(shown(grown).fits).toBe(false)
  })

  it('keeps prepared systems out of sight until the organiser places the systems', () => {
    const own = setMap(newGame(6, { systemMode: 'organiser' }), { slug: null, link: full('6-standard') })
    const table = updateSettings(own, { ...own, systemMode: 'table' }, catalogue, seeded())
    expect(tilesIn(shown(table, organiser).link)).toBe(0)
    const edited = setMap(table, { slug: null, link: shown(table, organiser).link })
    expect(tilesIn(shown(updateSettings(edited, { ...edited, systemMode: 'organiser' }, catalogue, seeded())).link)).toBe(30)
  })

  it('takes the systems of a saved map chosen instead, and keeps the game’s when it has none', () => {
    const own = setMap(newGame(6, { systemMode: 'organiser' }), { slug: null, link: full('6-standard') })
    const table = updateSettings(own, { ...own, systemMode: 'table' }, catalogue, seeded())
    const start = starting(boardBySlug.get('6-standard')!)
    const choose = (tiles: Record<string, string>) => setMap(table, { slug: null, link: writeSaved({ ...start, locked: [], options: usualOptions(start.map), map: { ...start.map, tiles } }) })
    expect(choose({ '0,-1': '27' }).map!.map.tiles).toEqual({ '0,-1': '27' })
    expect(choose({}).map!.map.tiles).toEqual(own.map!.map.tiles)
  })
})

describe('the locks on prepared systems', () => {
  it('survive editing the layout while the systems are out of sight', () => {
    const own = setMap(newGame(6, { systemMode: 'organiser' }), { slug: null, link: full('6-standard', 3) })
    const table = updateSettings(own, { ...own, systemMode: 'table' }, catalogue, seeded())
    const edited = setMap(table, { slug: null, link: shown(table, organiser).link })
    expect(edited.map!.locked).toEqual(own.map!.locked)
    expect(edited.map!.locked).toHaveLength(3)
  })
})

describe('a map hidden until factions are settled', () => {
  const hidden = setMap(newGame(6, { systemMode: 'organiser', mapVisibility: 'factions' }), { slug: null, link: full('6-standard') })

  it('is sent to the organiser and not to players', () => {
    expect(tilesIn(shown(hidden, organiser).link)).toBe(30)
    expect(shown(hidden)).toMatchObject({ hidden: true })
    expect(tilesIn(shown(hidden).link)).toBe(0)
  })

  it('does not send the name or settings of the map to players', () => {
    const start = starting(boardBySlug.get('6-standard')!)
    const options = { ...usualOptions(start.map), minLegendary: 2 }
    const link = writeSaved({ ...start, name: 'Secret', weights: { ...usualWeights, tech: 3 }, options, locked: [], map: deal(start.map, new Set(), { ...options, expansions: ['pok', 'te'] }, seeded()).map })
    const secret = setMap(newGame(6, { systemMode: 'organiser', mapVisibility: 'factions' }), { slug: null, link })
    expect(readSaved(shown(secret, organiser).link)).toMatchObject({ name: 'Secret', weights: { tech: 3 } })
    const sent = readSaved(shown(secret).link)!
    expect(sent.name).toBeUndefined()
    expect(sent.weights).toEqual(usualWeights)
    expect(sent.options).toEqual(usualOptions(sent.map))
  })

  it('stays revealed when a player joins, and is hidden again by a restart', () => {
    const ready = settleMap({ ...hidden, stage: 'ready' }, seeded())
    expect(tilesIn(shown(ready).link)).toBe(30)
    expect(tilesIn(shown({ ...ready, stage: 'leftover' }).link)).toBe(30)
    expect(shown(restartDraft(ready)).hidden).toBe(true)
  })
})

describe('players placing the systems', () => {
  it('needs a speaker before game day and enough system tiles', () => {
    expect(failure(() => newGame(6, { systemMode: 'players', speakerMode: 'table' })).code).toBe('invalid')
    const nine = newGame(9, { systemMode: 'players', speakerMode: 'random', expansionIds: ['pok', 'te'] })
    expect(nine.systemMode).toBe('players')
    const six = newGame(6, { systemMode: 'players', speakerMode: 'random' })
    expect(failure(() => setMap(six, { slug: null, link: full('9-seven-each') })).code).toBe('invalid')
  })
})
