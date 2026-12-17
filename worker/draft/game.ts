import { assignColours, assignFactions } from './assign.ts'
import {
  availableColours,
  checkPlayerCount,
  checkSettings,
  factionPool,
  maxSetSize,
  minimumRanking,
} from './limits.ts'
import {
  type Catalogue,
  type Chance,
  type Game,
  GameError,
  type Player,
  type Result,
  type Settings,
  shuffle,
} from './model.ts'

export interface NewGame extends Settings {
  title: string
  plannedDate: string | null
  playerNames: string[]
  organiserSeat: number | null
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

function newPlayer(chance: Chance, name: string, seat: number): Player {
  return { id: chance.id(), name, seat, linkVersion: 1, isOrganiser: false, ...noDraft }
}

const noResult: Result = {
  factionId: null,
  colourId: null,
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
  const { playerNames, organiserSeat, ...rest } = input
  checkSettings(rest, playerNames.length, catalogue)
  if (organiserSeat !== null && !playerNames.some((_, i) => i + 1 === organiserSeat)) {
    throw new GameError('invalid', "The organiser's seat must be one of the players.")
  }
  return {
    ...rest,
    id: chance.id(),
    organiserId,
    createdAt,
    speakerPlayerId: null,
    stage: 'setting_up',
    version: 1,
    removedPlayersBans: [],
    players: playerNames.map((name, i) => ({
      ...newPlayer(chance, name, i + 1),
      isOrganiser: organiserSeat === i + 1,
    })),
  }
}

export function updateDetails(game: Game, details: { title: string; plannedDate: string | null }): Game {
  return { ...game, ...details }
}

export function updateSettings(game: Game, settings: Settings, catalogue: Catalogue): Game {
  if (game.stage !== 'setting_up') throw new GameError('conflict', 'The draft has already started.')
  checkSettings(settings, game.players.length, catalogue)
  return { ...game, ...settings, speakerPlayerId: settings.speakerMode === 'organiser' ? game.speakerPlayerId : null }
}

export function setSeats(game: Game, playerIds: readonly string[]): Game {
  const same = playerIds.length === game.players.length && new Set(playerIds).size === playerIds.length
  if (!same || game.players.some((p) => !playerIds.includes(p.id))) {
    throw new GameError('conflict', 'The players have changed.')
  }
  return {
    ...game,
    players: game.players.map((p) => {
      const seat = playerIds.indexOf(p.id) + 1
      return seat === p.seat ? p : { ...p, seat }
    }),
  }
}

export function setSpeaker(game: Game, playerId: string): Game {
  if (game.speakerMode !== 'organiser') throw new GameError('conflict', "The organiser isn't choosing the speaker.")
  findPlayer(game, playerId)
  return { ...game, speakerPlayerId: playerId }
}

export function startDraft(game: Game, catalogue: Catalogue, chance: Chance): Game {
  if (game.stage !== 'setting_up') throw new GameError('conflict', 'The draft has already started.')
  checkSettings(game, game.players.length, catalogue)
  let players = game.players
  if (game.seatMode === 'random') {
    const order = shuffle(players, chance)
    players = players.map((p) => ({ ...p, seat: order.indexOf(p) + 1 }))
  }
  if (game.method === 'dealt_sets') {
    const deck = shuffle(factionPool(game.expansionIds, catalogue), chance)
    players = players.map((p, i) => ({ ...p, dealt: deck.slice(i * game.setSize!, (i + 1) * game.setSize!) }))
  }
  const speakerPlayerId =
    game.speakerMode === 'random' ? players[chance.int(players.length)]!.id : game.speakerPlayerId
  return { ...game, players, speakerPlayerId, stage: game.method === 'dealt_sets' ? 'picking' : 'banning' }
}

export function restartDraft(game: Game): Game {
  return {
    ...game,
    stage: 'setting_up',
    speakerPlayerId: game.speakerMode === 'organiser' ? game.speakerPlayerId : null,
    removedPlayersBans: [],
    players: game.players.map((p) => ({ ...p, ...noDraft })),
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
    throw new GameError('invalid', "That faction isn't in this game.")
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
    if (colourIds.length > 0) throw new GameError('invalid', "Colours can't be chosen at this point.")
    if (leftoverTurn(game)?.id !== playerId) throw new GameError('conflict', "It isn't this player's turn to pick.")
    if (!factionId) throw new GameError('invalid', 'Choose a faction.')
    if (!leftoverFactions(game, catalogue).includes(factionId)) {
      throw new GameError('conflict', "That faction isn't available.")
    }
    const result = { ...player.result!, factionId, byOrganiser }
    return advance(replace(game, { ...player, result }), catalogue, chance)
  }
  const player = submitter(game, actor, playerId, 'picking', (p) => p.pick)
  if (player.result) throw new GameError('conflict', 'This player already has a faction.')
  if (byOrganiser && !game.setsVisible) {
    if (factionId) throw new GameError('invalid', "Pick a faction from this player's set.")
    factionId = player.dealt[chance.int(player.dealt.length)]!
  }
  if (!factionId) throw new GameError('invalid', 'Choose a faction.')
  if (!player.dealt.includes(factionId)) throw new GameError('invalid', "That faction isn't in this player's set.")
  if (colourIds.length > 0 && game.players.some((p) => p.result?.colourId)) {
    throw new GameError('invalid', 'Colours have already been given out.')
  }
  checkColours(game, colourIds, catalogue)
  return advance(replace(game, { ...player, pick: { factionId, byOrganiser }, colourIds }), catalogue, chance)
}

export function renamePlayer(game: Game, playerId: string, name: string): Game {
  return replace(game, { ...findPlayer(game, playerId), name })
}

export function resetLink(game: Game, playerId: string): Game {
  const player = findPlayer(game, playerId)
  return replace(game, { ...player, linkVersion: player.linkVersion + 1 })
}

export function replacePlayer(game: Game, playerId: string, name: string, asOrganiser = false): Game {
  const player = findPlayer(game, playerId)
  checkOrganiserSeat(game, playerId, asOrganiser)
  return replace(game, { ...player, name, isOrganiser: asOrganiser, linkVersion: player.linkVersion + 1 })
}

export function addPlayer(game: Game, name: string, catalogue: Catalogue, chance: Chance, asOrganiser = false): Game {
  const count = game.players.length + 1
  checkPlayerCount(game.expansionIds, count)
  let player = newPlayer(chance, name, count)
  checkOrganiserSeat(game, player.id, asOrganiser)
  player = { ...player, isOrganiser: asOrganiser }
  let stage = game.stage
  if (game.stage === 'setting_up') {
    const max = maxSetSize(game.expansionIds, count, catalogue)
    if (game.method === 'dealt_sets' && game.setSize! > max) {
      throw new GameError(
        'invalid',
        `With one more player, each can be dealt at most ${max} factions. Lower the set size first.`,
      )
    }
    const added = { ...game, players: [...game.players, player] }
    checkSettings(added, added.players.length, catalogue)
    return added
  }
  if (game.method === 'dealt_sets') {
    const held = new Set(game.players.flatMap((p) => (p.result ? [p.result.factionId] : p.dealt)))
    const free = factionPool(game.expansionIds, catalogue).filter((id) => !held.has(id))
    if (free.length === 0) {
      throw new GameError('conflict', 'Every faction has been dealt. Add this player once the others have picked.')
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
  return { ...game, stage, players: [...game.players, player] }
}

export function removePlayer(game: Game, playerId: string, catalogue: Catalogue, chance: Chance): Game {
  const gone = findPlayer(game, playerId)
  checkPlayerCount(game.expansionIds, game.players.length - 1)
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
    else if (game.speakerMode === 'draft') speakerPlayerId = lastInDraw(players)
    else speakerPlayerId = null
  }
  return advance({ ...game, players, removedPlayersBans, speakerPlayerId }, catalogue, chance)
}

function advance(game: Game, catalogue: Catalogue, chance: Chance): Game {
  switch (game.stage) {
    case 'banning':
      return game.players.every((p) => p.ban) ? { ...game, stage: 'ranking' } : game
    case 'ranking':
      return game.players.every((p) => p.ranking) ? closeRanking(game, catalogue, chance) : game
    case 'leftover':
      return leftoverTurn(game) ? game : finish(game, catalogue, chance)
    case 'picking':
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
    return { ...p, result: { ...placement, colourId: null, byOrganiser: false } }
  })
  const speakerPlayerId = game.speakerMode === 'draft' ? lastInDraw(players) : game.speakerPlayerId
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

function lastInDraw(players: readonly Player[]): string | null {
  const drawn = players.filter((p) => p.result?.drawPosition)
  return drawn.sort((a, b) => b.result!.drawPosition! - a.result!.drawPosition!)[0]?.id ?? null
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

function checkOrganiserSeat(game: Game, playerId: string, asOrganiser: boolean): void {
  if (asOrganiser && game.players.some((p) => p.isOrganiser && p.id !== playerId)) {
    throw new GameError('invalid', "You're already one of the players.")
  }
}

function checkList(ids: readonly string[], allowed: readonly string[], noun: string): void {
  if (new Set(ids).size !== ids.length) throw new GameError('invalid', `Rank each ${noun} only once.`)
  if (ids.some((id) => !allowed.includes(id))) throw new GameError('invalid', `That ${noun} isn't available.`)
}

function checkColours(game: Game, colourIds: readonly string[], catalogue: Catalogue): void {
  if (game.colourMode !== 'players' && colourIds.length > 0) {
    throw new GameError('invalid', "Players aren't choosing colours in this game.")
  }
  checkList(colourIds, availableColours(game.expansionIds, game.players.length, catalogue), 'colour')
}
