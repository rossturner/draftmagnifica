import { checkMilty, checkMiltyCount, drawPool, resizedFor, raisedFor, reslice, startMilty } from '../milty/draft.ts'
import { inPlay, playLocked } from '../play/locked.ts'
import { checkTwilight, raisedPacks, startTwilight } from '../twilight/draft.ts'
import { assignColours, assignFactions } from './assign.ts'
import {
  availableColours,
  checkPlayerCount,
  checkSettings,
  factionPool,
  maxSetSize,
  minimumRanking,
} from './limits.ts'
import { buildLocked, checkSystems, hasChoice, setMap, withoutBuild } from './map.ts'
import {
  type Catalogue,
  type Chance,
  type Game,
  GameError,
  type LayoutChoice,
  type Player,
  type Result,
  type Settings,
  shuffle,
} from './model.ts'

export interface NewGame extends Settings {
  title: string
  plannedDate: string | null
  note: string
  playerNames: string[]
  layout?: LayoutChoice | undefined
  pasted?: string | null | undefined
}

export interface GameForm extends Settings {
  title: string
  plannedDate: string | null
  note: string
  players: { id: string | null; name: string }[]
  layout?: LayoutChoice | undefined
  pasted?: string | null | undefined
}

export interface Actor {
  organiser: boolean
  playerId: string | null
}

const noDraft = {
  joinedAfterBans: false,
  ban: null,
  ranking: null,
  colourIds: [],
  dealt: [],
  pick: null,
  result: null,
} satisfies Partial<Player>

const modeDecides = () => new GameError('conflict', 'Twilight’s Fall decides this itself.')
const playersFixed = () => new GameError('conflict', 'The draft has started. Restart it to change the players.')

const hasDraftData = (p: Player) =>
  p.joinedAfterBans || p.ban || p.ranking || p.colourIds.length > 0 || p.dealt.length > 0 || p.pick || p.result

function newPlayer(chance: Chance, name: string, seat: number): Player {
  return { id: chance.id(), name, seat, linkVersion: 1, ...noDraft }
}

const noResult: Result = {
  factionId: null,
  colourId: null,
  kingId: null,
  homeId: null,
  rankReceived: null,
  drawPosition: null,
  priorityPosition: null,
  byOrganiser: false,
}

const byPriority = (a: Player, b: Player) => a.result!.priorityPosition! - b.result!.priorityPosition!

export function createGame(
  input: NewGame,
  organiserId: string,
  createdAt: string,
  catalogue: Catalogue,
  chance: Chance,
): Game {
  const { playerNames, layout, pasted, ...rest } = input
  checkSettings(rest, playerNames.length, catalogue)
  checkTwilight(rest, playerNames.length)
  if (rest.setup === 'milty') checkMilty(rest, playerNames.length, catalogue)
  const made: Game = {
    ...rest,
    id: chance.id(),
    organiserId,
    createdAt,
    speakerPlayerId: null,
    victoryPoints: 10,
    stage: 'setting_up',
    version: 1,
    removedPlayersBans: [],
    players: playerNames.map((name, i) => newPlayer(chance, name, i + 1)),
    layoutSlug: null,
    map: null,
    mapRevealed: false,
    build: null,
    records: [],
    playCounter: 0,
    draftState: null,
    twilightState: null,
  }
  if (made.setup === 'milty') return reslice(null, made, pasted, chance)
  return layout ? setMap(made, layout) : checkSystems(made)
}

export function updateDetails(
  game: Game,
  details: { title: string; plannedDate: string | null; note: string },
): Game {
  return { ...game, ...details }
}

export function updateGame(game: Game, form: GameForm, catalogue: Catalogue, chance: Chance): Game {
  if (game.stage !== 'setting_up') throw new GameError('conflict', 'The draft has already started.')
  const { players: entries, title, plannedDate, note, layout, pasted, ...given } = form
  const settings = entries.length > game.players.length ? raisedFor(given, entries.length) : given
  const known = entries.flatMap((entry) => (entry.id === null ? [] : [entry.id]))
  if (new Set(known).size !== known.length || known.some((id) => !game.players.some((p) => p.id === id))) {
    throw new GameError('conflict', 'The players have changed.')
  }
  checkSettings(settings, entries.length, catalogue)
  checkTwilight(settings, entries.length)
  if (settings.setup === 'milty') checkMilty(settings, entries.length, catalogue)
  const players = entries.map((entry, i) => {
    const seat = i + 1
    const existing = game.players.find((p) => p.id === entry.id)
    if (!existing) return newPlayer(chance, entry.name, seat)
    const same = existing.name === entry.name && existing.seat === seat
    return same ? existing : { ...existing, name: entry.name, seat }
  })
  const made = {
    ...game,
    ...settings,
    title,
    plannedDate,
    note,
    players,
    layoutSlug: players.length === game.players.length ? game.layoutSlug : null,
    speakerPlayerId: keptSpeaker(game, settings, players),
  }
  const resliced = reslice(game, made, pasted, chance)
  if (resliced.setup === 'milty') return resliced
  return layout ? setMap(resliced, layout) : checkSystems(resliced)
}

export function updateSettings(game: Game, settings: Settings, catalogue: Catalogue, chance: Chance): Game {
  if (game.stage !== 'setting_up') throw new GameError('conflict', 'The draft has already started.')
  checkSettings(settings, game.players.length, catalogue)
  checkTwilight(settings, game.players.length)
  if (settings.setup === 'milty') checkMilty(settings, game.players.length, catalogue)
  const made = reslice(game, { ...game, ...settings, speakerPlayerId: keptSpeaker(game, settings, game.players) }, null, chance)
  return made.setup === 'milty' ? made : checkSystems(made)
}

function keptSpeaker(game: Game, { setup, mode, speakerMode }: Settings, players: readonly Player[]): string | null {
  return setup !== 'milty' && mode !== 'twilight' && speakerMode === 'organiser' && players.some((p) => p.id === game.speakerPlayerId) ? game.speakerPlayerId : null
}

export function setSeats(game: Game, playerIds: readonly string[]): Game {
  if (inPlay(game)) throw playLocked()
  if (game.mode === 'twilight' && game.setup !== 'milty') throw modeDecides()
  if (game.setup === 'milty' && game.stage !== 'setting_up') throw new GameError('conflict', 'The pick order is fixed once the draft starts.')
  if (hasChoice(game)) throw buildLocked()
  const same = playerIds.length === game.players.length && new Set(playerIds).size === playerIds.length
  if (!same || game.players.some((p) => !playerIds.includes(p.id))) {
    throw new GameError('conflict', 'The players have changed.')
  }
  return {
    ...withoutBuild(game),
    players: game.players.map((p) => {
      const seat = playerIds.indexOf(p.id) + 1
      return seat === p.seat ? p : { ...p, seat }
    }),
  }
}

export function setSpeaker(game: Game, playerId: string): Game {
  if (inPlay(game)) throw playLocked()
  if (game.mode === 'twilight') throw modeDecides()
  if (game.setup === 'milty') throw new GameError('conflict', 'In a Milty draft the player in seat 1 starts as speaker.')
  if (game.speakerMode !== 'organiser') throw new GameError('conflict', 'The organiser does not choose the speaker in this game.')
  if (hasChoice(game)) throw buildLocked()
  findPlayer(game, playerId)
  return { ...withoutBuild(game), speakerPlayerId: playerId }
}

export function startDraft(game: Game, catalogue: Catalogue, chance: Chance): Game {
  if (game.stage !== 'setting_up') throw new GameError('conflict', 'The draft has already started.')
  checkSettings(game, game.players.length, catalogue)
  if (game.setup === 'milty') return startMilty(game, catalogue, chance)
  if (game.mode === 'twilight') return startTwilight(game, chance)
  let players = game.players
  if (game.seatMode === 'random') {
    const order = shuffle(players, chance)
    players = players.map((p) => {
      const seat = order.indexOf(p) + 1
      return seat === p.seat ? p : { ...p, seat }
    })
  }
  if (game.method === 'dealt_sets') {
    const deck = shuffle(factionPool(game.expansionIds, catalogue), chance)
    players = players.map((p, i) => ({ ...p, dealt: deck.slice(i * game.setSize!, (i + 1) * game.setSize!) }))
  }
  const speakerPlayerId =
    game.speakerMode === 'random' ? players[chance.int(players.length)]!.id : game.speakerPlayerId
  return { ...game, players, speakerPlayerId, stage: game.method === 'ban_rank' ? 'banning' : 'picking' }
}

function orderedSeats(game: Game): Player[] {
  const order = game.draftState?.order ?? []
  if (game.setup !== 'milty' || game.milty?.orderMode !== 'manual' || order.length !== game.players.length) return game.players
  return game.players.map((p) => {
    const seat = order.indexOf(p.id) + 1
    return seat === p.seat ? p : { ...p, seat }
  })
}

export function restartDraft(game: Game): Game {
  return {
    ...withoutBuild(game),
    stage: 'setting_up',
    speakerPlayerId: game.setup !== 'milty' && game.mode !== 'twilight' && game.speakerMode === 'organiser' ? game.speakerPlayerId : null,
    removedPlayersBans: [],
    twilightState: null,
    draftState: game.draftState && (game.draftState.picks.length || game.draftState.order.length || game.draftState.pool.length) ? { ...game.draftState, pool: [], order: [], picks: [] } : game.draftState,
    records: [],
    playCounter: game.playCounter + (game.records.length > 0 ? 1 : 0),
    mapRevealed: false,
    players: orderedSeats(game).map((p) => (hasDraftData(p) ? { ...p, ...noDraft } : p)),
  }
}

export function bannedFactions(game: Game): Set<string> {
  const bans = [...game.players.map((p) => p.ban?.factionId), ...game.removedPlayersBans.map((b) => b.factionId)]
  return new Set(bans.filter((id): id is string => !!id))
}

export function rankableFactions(game: Game, catalogue: Catalogue): string[] {
  const banned = bannedFactions(game)
  return factionPool(game.expansionIds, catalogue).filter((id) => !banned.has(id))
}

export function leftoverFactions(game: Game, catalogue: Catalogue): string[] {
  const taken = new Set(game.players.map((p) => p.result?.factionId))
  return rankableFactions(game, catalogue).filter((id) => !taken.has(id))
}

export function leftoverTurn(game: Game): Player | null {
  if (game.stage !== 'leftover') return null
  const waiting = game.players.filter((p) => p.result && !p.result.factionId)
  return waiting.sort(byPriority)[0] ?? null
}

export function submitBan(
  game: Game,
  actor: Actor,
  playerId: string,
  factionId: string | null,
  catalogue: Catalogue,
  chance: Chance,
): Game {
  const player = submitter(game, actor, playerId, 'banning', (p) => p.ban)
  if (factionId && !factionPool(game.expansionIds, catalogue).includes(factionId)) {
    throw new GameError('invalid', 'That faction is not in this game.')
  }
  const ban = { id: player.ban?.id ?? chance.id(), factionId, byOrganiser: actor.playerId !== playerId }
  return advance(replace(game, { ...player, ban }), catalogue, chance)
}

export function submitRanking(
  game: Game,
  actor: Actor,
  playerId: string,
  factionIds: string[],
  colourIds: string[],
  catalogue: Catalogue,
  chance: Chance,
): Game {
  const player = submitter(game, actor, playerId, 'ranking', (p) => p.ranking)
  const minimum = minimumRanking(game.players.length)
  if (factionIds.length < minimum) throw new GameError('invalid', `Rank at least ${minimum} factions.`)
  checkList(factionIds, rankableFactions(game, catalogue), 'faction')
  checkColours(game, colourIds, catalogue)
  const ranking = { factionIds, byOrganiser: actor.playerId !== playerId }
  return advance(replace(game, { ...player, ranking, colourIds }), catalogue, chance)
}

export function submitPick(
  game: Game,
  actor: Actor,
  playerId: string,
  factionId: string | null,
  colourIds: string[],
  catalogue: Catalogue,
  chance: Chance,
): Game {
  const byOrganiser = actor.playerId !== playerId
  if (game.stage === 'leftover') {
    const player = submitter(game, actor, playerId, 'leftover', () => null)
    if (colourIds.length > 0) throw new GameError('invalid', 'Colours cannot be chosen at this point.')
    if (leftoverTurn(game)?.id !== playerId) throw new GameError('conflict', "It is not this player's turn to choose.")
    if (!factionId) throw new GameError('invalid', 'Choose a faction.')
    if (!leftoverFactions(game, catalogue).includes(factionId)) {
      throw new GameError('conflict', 'That faction is not available.')
    }
    const result = { ...player.result!, factionId, byOrganiser }
    return advance(replace(game, { ...player, result }), catalogue, chance)
  }
  const player = submitter(game, actor, playerId, 'picking', (p) => p.pick)
  if (player.result) throw new GameError('conflict', 'This player already has a faction.')
  if (byOrganiser && !game.setsVisible) {
    throw new GameError('forbidden', 'What each player has been offered is hidden. To choose for this player, open their link in a private window.')
  }
  if (!factionId) throw new GameError('invalid', 'Choose a faction.')
  if (!player.dealt.includes(factionId)) throw new GameError('invalid', 'That faction is not one this player was offered.')
  if (colourIds.length > 0 && game.players.some((p) => p.result?.colourId)) {
    throw new GameError('invalid', 'Colours have already been assigned.')
  }
  checkColours(game, colourIds, catalogue)
  return advance(replace(game, { ...player, pick: { factionId, byOrganiser }, colourIds }), catalogue, chance)
}

function checkAssigning(game: Game): void {
  if (game.mode === 'twilight') throw modeDecides()
  if (game.setup === 'milty') throw new GameError('conflict', 'The organiser does not assign factions in this game.')
  if (game.method !== 'assigned') throw new GameError('conflict', 'The organiser does not assign factions in this game.')
  if (game.stage === 'setting_up') throw new GameError('conflict', 'Start the draft before assigning factions.')
}

export function assignFaction(game: Game, playerId: string, factionId: string | null, catalogue: Catalogue): Game {
  checkAssigning(game)
  if (game.stage !== 'picking') throw new GameError('conflict', 'The factions have been confirmed. Restart the draft to change them.')
  const player = findPlayer(game, playerId)
  if (player.result?.colourId) {
    throw new GameError('conflict', 'This player’s faction has been confirmed. Restart the draft to change it.')
  }
  if (factionId === null) return player.result ? replace(game, { ...player, result: null }) : game
  if (!factionPool(game.expansionIds, catalogue).includes(factionId)) {
    throw new GameError('invalid', 'That faction is not in this game.')
  }
  if (game.players.some((p) => p.id !== playerId && p.result?.factionId === factionId)) {
    throw new GameError('conflict', 'Another player has that faction.')
  }
  if (player.result?.factionId === factionId) return game
  return replace(game, { ...player, result: { ...noResult, factionId, byOrganiser: true } })
}

export function confirmAssignments(game: Game, catalogue: Catalogue, chance: Chance): Game {
  checkAssigning(game)
  if (game.stage === 'ready') throw new GameError('conflict', 'The factions have already been confirmed.')
  if (game.players.some((p) => !p.result?.factionId)) throw new GameError('invalid', 'Give every player a faction first.')
  return finish(game, catalogue, chance)
}

export function renamePlayer(game: Game, playerId: string, name: string): Game {
  return replace(game, { ...findPlayer(game, playerId), name })
}

export function resetLink(game: Game, playerId: string): Game {
  const player = findPlayer(game, playerId)
  return replace(game, { ...player, linkVersion: player.linkVersion + 1 })
}

export function replacePlayer(game: Game, playerId: string, name: string): Game {
  const player = findPlayer(game, playerId)
  const renamed = game.build?.placements.some((p) => p.playerId === playerId && p.placedByName === null)
  const build = renamed && game.build ? {
    ...game.build,
    placements: game.build.placements.map((p) => (p.playerId === playerId && p.placedByName === null ? { ...p, placedByName: player.name } : p)),
  } : game.build
  return { ...replace(game, { ...player, name, linkVersion: player.linkVersion + 1 }), build }
}

export function addPlayer(game: Game, name: string, catalogue: Catalogue, chance: Chance): Game {
  if (inPlay(game)) throw playLocked()
  if ((game.setup === 'milty' || game.mode === 'twilight') && game.stage !== 'setting_up') throw playersFixed()
  const count = game.players.length + 1
  if (game.setup === 'milty') checkMiltyCount(count)
  checkPlayerCount(game.expansionIds, count)
  let player = newPlayer(chance, name, count)
  let stage = game.stage
  if (game.stage === 'setting_up') {
    const max = maxSetSize(game.expansionIds, count, catalogue)
    if (game.setup !== 'milty' && game.mode !== 'twilight' && game.method === 'dealt_sets' && game.setSize! > max) {
      throw new GameError(
        'invalid',
        `With one more player, each player can be offered at most ${max} factions. Offer fewer factions first.`,
      )
    }
    const added = { ...withoutBuild(game), twilight: raisedPacks(game, count), players: [...game.players, player] }
    checkSettings(added, added.players.length, catalogue)
    checkTwilight(added, added.players.length)
    return resizedFor({ ...added, layoutSlug: null }, catalogue, chance)
  }
  if (game.method === 'assigned') {
    stage = 'picking'
  } else if (game.method === 'dealt_sets') {
    const held = new Set(game.players.flatMap((p) => (p.result ? [p.result.factionId] : p.dealt)))
    const free = factionPool(game.expansionIds, catalogue).filter((id) => !held.has(id))
    if (free.length === 0) {
      throw new GameError('conflict', 'Every faction has been offered to a player. Add this player once the others have chosen.')
    }
    player = { ...player, dealt: shuffle(free, chance).slice(0, game.setSize!) }
    stage = 'picking'
  } else if (game.stage === 'ranking') {
    player = { ...player, joinedAfterBans: true }
  } else if (game.stage !== 'banning') {
    const last = Math.max(...game.players.map((p) => p.result!.priorityPosition!))
    player = { ...player, joinedAfterBans: true, result: { ...noResult, priorityPosition: last + 1 } }
    stage = 'leftover'
  }
  return { ...withoutBuild(game), stage, layoutSlug: null, players: [...game.players, player] }
}

export function removePlayer(game: Game, playerId: string, catalogue: Catalogue, chance: Chance): Game {
  if (inPlay(game)) throw playLocked()
  if ((game.setup === 'milty' || game.mode === 'twilight') && game.stage !== 'setting_up') throw playersFixed()
  const gone = findPlayer(game, playerId)
  checkPlayerCount(game.expansionIds, game.players.length - 1)
  if (game.setup === 'milty') checkMiltyCount(game.players.length - 1)
  const players = game.players
    .filter((p) => p.id !== playerId)
    .map((p) => (p.seat > gone.seat ? { ...p, seat: p.seat - 1 } : p))
  const removedPlayersBans = [...game.removedPlayersBans]
  if (game.stage !== 'banning' && gone.ban?.factionId) {
    removedPlayersBans.push({ ...gone.ban, factionId: gone.ban.factionId })
  }
  let speakerPlayerId = game.speakerPlayerId
  if (speakerPlayerId === playerId) {
    if (game.speakerMode === 'random') speakerPlayerId = players[chance.int(players.length)]!.id
    else if (game.speakerMode === 'draft') speakerPlayerId = lowestChoice(players)
    else speakerPlayerId = null
  }
  return advance(resizedFor({ ...withoutBuild(game), players, removedPlayersBans, speakerPlayerId, layoutSlug: null }, catalogue, chance), catalogue, chance)
}

function advance(game: Game, catalogue: Catalogue, chance: Chance): Game {
  switch (game.stage) {
    case 'banning':
      if (game.setup === 'milty') return game.players.every((p) => p.ban) ? drawPool(game, catalogue, chance) : game
      return game.players.every((p) => p.ban) ? { ...game, stage: 'ranking' } : game
    case 'ranking':
      return game.players.every((p) => p.ranking) ? closeRanking(game, catalogue, chance) : game
    case 'leftover':
      return leftoverTurn(game) ? game : finish(game, catalogue, chance)
    case 'picking':
      if (game.method === 'assigned') {
        return game.players.every((p) => p.result?.colourId) ? { ...game, stage: 'ready' } : game
      }
      return game.players.every((p) => p.pick || p.result) ? closePicking(game, catalogue, chance) : game
    default:
      return game
  }
}

function closeRanking(game: Game, catalogue: Catalogue, chance: Chance): Game {
  const placements = assignFactions(
    game.players.map((p) => ({
      id: p.id,
      banned: !!p.ban?.factionId,
      joinedAfterBans: p.joinedAfterBans,
      ranking: p.ranking!.factionIds,
    })),
    chance,
  )
  const players = game.players.map((p) => {
    const { id: _, ...placement } = placements.find((r) => r.id === p.id)!
    return { ...p, result: { ...placement, colourId: null, kingId: null, homeId: null, byOrganiser: false } }
  })
  const speakerPlayerId = game.speakerMode === 'draft' ? lowestChoice(players) : game.speakerPlayerId
  return advance({ ...game, players, speakerPlayerId, stage: 'leftover' }, catalogue, chance)
}

function closePicking(game: Game, catalogue: Catalogue, chance: Chance): Game {
  const players = game.players.map((p) =>
    p.result
      ? p
      : {
          ...p,
          result: { ...noResult, factionId: p.pick!.factionId, byOrganiser: p.pick!.byOrganiser },
        },
  )
  return finish({ ...game, players }, catalogue, chance)
}

function finish(game: Game, catalogue: Catalogue, chance: Chance): Game {
  const waiting = game.players.filter((p) => !p.result!.colourId)
  const ordered =
    game.method === 'ban_rank'
      ? waiting.sort(byPriority)
      : shuffle(waiting, chance)
  const used = new Set(game.players.map((p) => p.result!.colourId))
  const lateJoin = used.size > 1 || !used.has(null)
  const colours = assignColours(
    lateJoin && game.colourMode === 'players' ? 'faction' : game.colourMode,
    ordered.map((p) => ({ id: p.id, seat: p.seat, factionId: p.result!.factionId!, ranking: p.colourIds })),
    availableColours(game.expansionIds, game.players.length, catalogue).filter((c) => !used.has(c)),
    catalogue,
    chance,
  )
  const players = game.players.map((p) =>
    p.result!.colourId ? p : { ...p, result: { ...p.result!, colourId: colours.get(p.id)! } },
  )
  return { ...game, players, stage: 'ready' }
}

function lowestChoice(players: readonly Player[]): string | null {
  const drawn = players.filter((p) => p.result?.drawPosition)
  const depth = (p: Player) => p.result!.rankReceived ?? Number.MAX_SAFE_INTEGER
  const [lowest] = drawn.sort(
    (a, b) => depth(b) - depth(a) || b.result!.drawPosition! - a.result!.drawPosition!,
  )
  return lowest?.id ?? null
}

export function findPlayer(game: Game, playerId: string): Player {
  const player = game.players.find((p) => p.id === playerId)
  if (!player) throw new GameError('not_found', 'That player is no longer in the game.')
  return player
}

function replace(game: Game, player: Player): Game {
  return { ...game, players: game.players.map((p) => (p.id === player.id ? player : p)) }
}

function submitter(
  game: Game,
  actor: Actor,
  playerId: string,
  stage: Game['stage'],
  existing: (player: Player) => unknown,
): Player {
  if (game.mode === 'twilight') throw modeDecides()
  if (actor.playerId !== playerId && !actor.organiser) {
    throw new GameError('forbidden', 'You can only submit your own choices.')
  }
  const player = findPlayer(game, playerId)
  if (game.stage !== stage) throw new GameError('conflict', 'The game has moved on to another stage.')
  if (actor.playerId !== playerId && existing(player)) {
    throw new GameError('conflict', 'This player has already submitted.')
  }
  return player
}

function checkList(ids: readonly string[], allowed: readonly string[], noun: string): void {
  if (new Set(ids).size !== ids.length) throw new GameError('invalid', `Rank each ${noun} only once.`)
  if (ids.some((id) => !allowed.includes(id))) throw new GameError('invalid', `That ${noun} is not available.`)
}

function checkColours(game: Game, colourIds: readonly string[], catalogue: Catalogue): void {
  if (game.colourMode !== 'players' && colourIds.length > 0) {
    throw new GameError('invalid', 'Players do not choose colours in this game.')
  }
  checkList(colourIds, availableColours(game.expansionIds, game.players.length, catalogue), 'colour')
}
