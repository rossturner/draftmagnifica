import { type Board, boardBySlug, boards } from '../map/boards.ts'
import { dealHands, enoughTiles, handHeldBy, homeTileOf, isForced, type Offer, offers, openSpaces, rings, turnAt } from '../map/build.ts'
import { chosenExpansions, readSaved, type Saved, usualOptions, writeSaved } from '../map/link.ts'
import { homesInOrder, homeTilesOf, neighbours } from '../map/moves.ts'
import { type GameMap, type Space, spaceKey } from '../map/spaces.ts'
import { expansionsOf } from '../map/strings.ts'
import type { Expansion } from '../map/tiles.ts'
import { usualWeights } from '../map/value.ts'
import { joinedTiles } from '../milty/draft.ts'
import { miltyLayout, miltyPlayers } from '../milty/slots.ts'
import { inPlay, playLocked } from '../play/locked.ts'
import type { Actor } from './game.ts'
import { type Build, type Chance, type Game, GameError, type LayoutChoice, type Placement, type Player } from './model.ts'

export const expansionsIn = (game: Pick<Game, 'expansionIds'>): Expansion[] => chosenExpansions(game.expansionIds as Expansion[])

export function defaultLayout(players: number, expansionIds: readonly string[]): Board | undefined {
  const hyperlanes = boardBySlug.get(`${players}-hyperlanes`)
  const available = hyperlanes && expansionsOf({ spaces: hyperlanes.spaces, tiles: {}, homes: {} }).every((id) => expansionIds.includes(id))
  return available ? hyperlanes : boards.find((board) => board.seats === players)
}

export function layoutSpaces(game: Pick<Game, 'map' | 'layoutSlug' | 'players' | 'expansionIds' | 'setup'>): Space[] {
  if (game.setup === 'milty' && miltyPlayers(game.players.length)) return miltyLayout(game.players.length).spaces
  if (game.map) return game.map.map.spaces
  const chosen = boardBySlug.get(game.layoutSlug ?? '')
  return (chosen?.seats === game.players.length ? chosen : defaultLayout(game.players.length, game.expansionIds)!).spaces
}

const systemsIn = (spaces: readonly Space[]) => spaces.filter((s) => s.kind === 'system').length
export const fits = (game: Game) => homesInOrder(layoutSpaces(game)).length === game.players.length
export const hasChoice = (game: Game) => !!game.build?.placements.some((p) => !p.automatic)
export const hasEnded = ({ hands, extras, placements }: NonNullable<Game['build']>) => placements.length === hands.flat().length + extras.length

type Seated = { players: readonly { seat: number | null; result: { factionId: string | null; homeId?: string | null } | null }[] }

export function homesOf(game: Seated, spaces: readonly Space[]): Record<number, string> {
  return Object.fromEntries(homesInOrder(spaces).flatMap((home, i) => {
    const result = game.players.find((p) => p.seat === i + 1)?.result
    const factionId = result?.homeId ?? result?.factionId
    const tile = factionId ? homeTileOf(factionId) : undefined
    return tile ? [[home.seat, tile]] : []
  }))
}

function tilesOf(game: Game): Record<string, string> {
  if (game.setup === 'milty') return joinedTiles(game)
  if (game.systemMode === 'organiser') return game.map?.map.tiles ?? {}
  if (game.systemMode === 'table' || !game.build) return {}
  return game.build.closed ? (game.map?.map.tiles ?? {}) : Object.fromEntries(game.build.placements.map((p) => [p.key, p.tile]))
}

export const mapOf = (game: Game): GameMap => ({ spaces: layoutSpaces(game), tiles: tilesOf(game), homes: {} })

export function savedOf(game: Game): Saved {
  const map = mapOf(game)
  if (game.setup === 'milty') return { map, expansions: expansionsIn(game), weights: usualWeights, locked: [], options: usualOptions(map), name: undefined }
  const { weights = usualWeights, locked = [], options = usualOptions(map), name } = game.map ?? {}
  const kept = game.systemMode !== 'players' || game.build?.closed ? locked : []
  return { map, expansions: expansionsIn(game), weights, locked: kept, options, name: name ?? undefined }
}

export function checkSystems(game: Game): Game {
  if (game.setup === 'milty') return game
  if (game.systemMode === 'players' && systemsIn(layoutSpaces(game)) < game.players.length) {
    throw new GameError('invalid', 'This board layout has fewer systems than players, so players cannot take turns placing them.')
  }
  if (game.systemMode === 'players' && !enoughTiles(systemsIn(layoutSpaces(game)), expansionsIn(game))) {
    throw new GameError('invalid', 'These expansions do not have enough system tiles for this board layout. Choose a smaller layout or add an expansion.')
  }
  return game
}

export const buildLocked = () => new GameError('conflict', 'Players have started placing systems. Restart the map to change this.')

const shapeOf = (spaces: readonly Space[]) =>
  new Set(spaces.map((s) => `${spaceKey(s)} ${s.kind} ${s.kind === 'home' ? s.seat : ''} ${s.kind === 'lane' ? `${s.tile} ${s.turn}` : ''}`))

export const sameShape = (a: readonly Space[], b: readonly Space[]) => {
  const [x, y] = [shapeOf(a), shapeOf(b)]
  return x.size === y.size && [...x].every((entry) => y.has(entry))
}

export function withoutBuild(game: Game): Game {
  const { build, map } = game
  if (!build?.closed || !map) return { ...game, build: null }
  const followsSite = sameShape(map.map.spaces, layoutSpaces({ ...game, map: null }))
  return { ...game, build: null, map: followsSite ? null : { ...map, locked: [], map: { ...map.map, tiles: {} } } }
}

export function setMap(game: Game, { slug, link, openedFrom }: LayoutChoice): Game {
  if (game.setup === 'milty') throw new GameError('conflict', 'In a Milty draft the board layout follows the number of players.')
  const ended = !!game.build && (game.build.closed || hasEnded(game.build))
  if (hasChoice(game) && !(ended && link !== null)) throw buildLocked()
  const build = ended && game.build ? { ...game.build, closed: true } : null
  if (inPlay(game) && link === null) throw playLocked()
  if (link === null) {
    if (slug !== null && !boardBySlug.has(slug)) throw new GameError('invalid', 'That board layout is not available.')
    return checkSystems({ ...game, layoutSlug: slug, map: null, build: null })
  }
  const content = readSaved(link)
  if (!content) throw new GameError('invalid', 'This map cannot be read, so it was not saved.')
  if (ended && openedFrom !== writeSaved(savedOf(game))) {
    throw new GameError('conflict', 'The map has changed since you opened the map builder. Go back to the game and open the map builder again.')
  }
  if (ended && !sameShape(content.map.spaces, layoutSpaces(game))) throw buildLocked()
  if (inPlay(game) && !sameShape(content.map.spaces, layoutSpaces(game))) throw playLocked()
  const takesTiles = game.systemMode === 'organiser' || build !== null
  const systems = new Set(content.map.spaces.filter((s) => s.kind === 'system').map(spaceKey))
  const source = takesTiles || !game.map || Object.keys(content.map.tiles).length > 0 ? content : game.map
  const tiles = Object.fromEntries(Object.entries(source.map.tiles).filter(([key]) => systems.has(key)))
  return checkSystems({ ...game, build, map: { ...content, expansions: expansionsIn(game), locked: source.locked.filter((key) => tiles[key]), map: { spaces: content.map.spaces, tiles, homes: {} } } })
}

export interface CurrentTurn {
  position: number
  player: Player
  held: string[]
  extra: boolean
  offers: Offer[]
}

const bySeat = (game: Game, seat: number) => game.players.find((p) => p.seat === seat + 1)!
const speakerSeat = (game: Game) => game.players.find((p) => p.id === game.speakerPlayerId)!.seat - 1
export const turnIn = (game: Game, position: number) =>
  turnAt(position, game.build!.extras.length, game.players.length, speakerSeat(game), game.handMode === 'passed')

export function handLeft({ hands, placements }: Build, hand: number): string[] {
  const placed = new Set(placements.map((p) => p.tile))
  return hands[hand]!.filter((tile) => !placed.has(tile))
}

export function heldBy(game: Game, player: Player): string[] {
  const { build } = game
  if (!build || hasEnded(build)) return []
  const { loop } = turnIn(game, build.placements.length)
  return handLeft(build, handHeldBy(player.seat - 1, loop, game.players.length, game.handMode === 'passed'))
}

function boardIn(game: Game) {
  const spaces = layoutSpaces(game)
  const near = neighbours(spaces)
  return { near, homeTiles: homeTilesOf({ spaces, homes: homesOf(game, spaces) }), rings: rings(spaces, near) }
}

function turnOn(game: Game, board: ReturnType<typeof boardIn>): CurrentTurn | null {
  const { build } = game
  if (!build || build.closed || hasEnded(build)) return null
  const position = build.placements.length
  const turn = turnIn(game, position)
  const held = turn.hand === null ? [build.extras[position]!] : handLeft(build, turn.hand)
  const placed = Object.fromEntries(build.placements.map((p) => [p.key, p.tile]))
  return { position, player: bySeat(game, turn.seat), held, extra: turn.hand === null, offers: offers(held, openSpaces(board.rings, placed), { ...board.homeTiles, ...placed }, board.near) }
}

export const turnOf = (game: Game) => (game.build ? turnOn(game, boardIn(game)) : null)

const withPlacements = (game: Game, placements: Placement[]): Game => ({ ...game, build: { ...game.build!, placements } })

function placeForced(game: Game, board: ReturnType<typeof boardIn>): Game {
  for (let turn = turnOn(game, board); turn && isForced(turn.offers); turn = turnOn(game, board)) {
    game = withPlacements(game, [...game.build!.placements, { ...turn.offers[0]!, playerId: turn.player.id, automatic: true, byOrganiser: false, placedByName: null }])
  }
  return game
}

export function waitingFor(game: Game): 'layout' | 'speaker' | null {
  if (game.setup === 'milty') return null
  if (game.systemMode !== 'players' || game.stage !== 'ready' || game.build) return null
  if (!fits(game)) return 'layout'
  return game.speakerPlayerId ? null : 'speaker'
}

export function settleMap(game: Game, chance: Chance): Game {
  if (game.stage !== 'ready') return game
  const shown = game.mapRevealed ? game : { ...game, mapRevealed: true }
  if (game.setup === 'milty') return shown
  if (game.systemMode !== 'players' || game.build || waitingFor(game)) return shown
  const dealt = dealHands(game.players.length, systemsIn(layoutSpaces(game)), expansionsIn(game), chance)
  const started = { ...shown, build: { ...dealt, placements: [], closed: false } }
  return placeForced(started, boardIn(started))
}

export function placeSystem(game: Game, actor: Actor, move: { position: number; tile: string; key: string }): Game {
  if (inPlay(game)) throw playLocked()
  const board = game.build ? boardIn(game) : null
  const turn = board && turnOn(game, board)
  if (!turn) throw new GameError('conflict', 'Players are not placing systems at the moment.')
  if (move.position !== turn.position) throw new GameError('conflict', 'Another system has been placed since you opened this page. Check the map and choose again.')
  if (!actor.organiser && actor.playerId !== turn.player.id) throw new GameError('conflict', 'It is not your turn to place a system.')
  if (!turn.offers.some((offer) => offer.tile === move.tile && offer.key === move.key)) throw new GameError('invalid', 'That system cannot go there.')
  const placement = { key: move.key, tile: move.tile, playerId: turn.player.id, automatic: false, byOrganiser: actor.playerId !== turn.player.id, placedByName: null }
  return placeForced(withPlacements(game, [...game.build!.placements, placement]), board!)
}

export function lastChoice(game: Game): number {
  return game.build && !game.build.closed ? game.build.placements.findLastIndex((p) => !p.automatic) : -1
}

export function undoPlacement(game: Game, actor: Actor, position: number): Game {
  if (inPlay(game)) throw playLocked()
  const last = lastChoice(game)
  if (last < 0) throw new GameError('conflict', 'There is no placement to take back.')
  if (position !== game.build!.placements.length) throw new GameError('conflict', 'Another system has been placed since you opened this page. Check the map and try again.')
  if (!actor.organiser && game.build!.placements[last]!.playerId !== actor.playerId) throw new GameError('conflict', 'Another player has placed a system since then.')
  return withPlacements(game, game.build!.placements.slice(0, last))
}

export function restartBuild(game: Game): Game {
  if (!game.build) throw new GameError('conflict', 'Players have not started placing systems.')
  if (inPlay(game)) throw playLocked()
  return withoutBuild(game)
}

export function closeBuild(game: Game): Game {
  if (!game.build || game.build.closed) return game
  return { ...game, map: savedOf(game), build: { ...game.build, closed: true } }
}
