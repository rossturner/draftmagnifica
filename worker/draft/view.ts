import { usualOptions, writeSaved } from '../map/link.ts'
import { usualWeights } from '../map/value.ts'
import { leftoverFactions, leftoverTurn, rankableFactions, type Actor } from './game.ts'
import { availableColours, factionPool, minimumRanking } from './limits.ts'
import { fits, heldBy, lastChoice, savedOf, turnIn, turnOf, waitingFor, withoutBuild } from './map.ts'
import { type Catalogue, type Game, GameError } from './model.ts'
import { viewPlay } from '../play/view.ts'

export function handForTurn(game: Game) {
  const turn = turnOf(game)
  if (!turn) throw new GameError('conflict', 'Players are not placing systems at the moment.')
  return { playerId: turn.player.id, position: turn.position, held: turn.held }
}

function viewBuild(game: Game, actor: Actor) {
  const { build } = game
  if (!build) return null
  const [count, total] = [game.players.length, build.hands.flat().length + build.extras.length]
  const turn = turnOf(game)
  const me = game.players.find((p) => p.id === actor.playerId) ?? null
  const mine = me && turn?.player.id === me.id
  const turns = turn ? Array.from({ length: Math.min(count + 1, total - turn.position) }, (_, i) => turnIn(game, turn.position + i)) : []
  const idAt = (seat: number) => game.players.find((p) => p.seat === seat + 1)!.id
  const next = turns.slice(1).map((t, i) => ({ playerId: idAt(t.seat), afterHandover: game.handMode === 'passed' && t.loop > turns[i]!.loop }))
  const last = lastChoice(game)
  return {
    position: build.placements.length,
    total,
    turn: turn && { playerId: turn.player.id, extra: turn.extra, twice: !turn.extra && next[0]?.playerId === turn.player.id },
    next,
    placements: build.placements.map((p, i) => ({
      key: p.key, tile: p.tile, playerId: p.playerId, automatic: p.automatic, byOrganiser: p.byOrganiser,
      name: p.placedByName ?? game.players.find((q) => q.id === p.playerId)!.name,
      extra: i < build.extras.length,
    })),
    hand: mine ? turn!.held : me ? heldBy(game, me) : null,
    passing: turn && !turn.extra && game.handMode === 'passed' && turn.held.length > 1 ? { toPlayerId: idAt(turn.player.seat % count) } : null,
    canUndo: last >= 0 && (actor.organiser || build.placements[last]!.playerId === actor.playerId),
  }
}

export function viewGame(game: Game, actor: Actor, catalogue: Catalogue) {
  const { stage, method } = game
  const assigned = method === 'assigned'
  const started = stage !== 'setting_up'
  const ready = stage === 'ready'
  const bansPublic = method === 'ban_rank' && started && stage !== 'banning'
  const rankingsPublic = method === 'ban_rank' && ready
  const resultsPublic = method === 'ban_rank' && (stage === 'leftover' || ready)
  const me = game.players.find((p) => p.id === actor.playerId) ?? null
  const seated = started || game.seatMode === 'manual'
  const bySeat = seated ? [...game.players].sort((a, b) => a.seat - b.seat) : game.players

  const saved = savedOf(game)
  const hidden = game.systemMode === 'organiser' && game.mapVisibility === 'factions' && !game.mapRevealed && !actor.organiser
  const unseen = { ...saved.map, tiles: {} }
  const sent = hidden ? { ...saved, name: undefined, weights: usualWeights, locked: [], options: usualOptions(unseen), map: unseen } : saved

  return {
    id: game.id,
    version: game.version,
    play: viewPlay(game),
    title: game.title,
    plannedDate: game.plannedDate,
    note: game.note,
    expansionIds: game.expansionIds,
    method,
    setSize: game.setSize,
    setsVisible: game.setsVisible,
    seatMode: game.seatMode,
    colourMode: game.colourMode,
    speakerMode: game.speakerMode,
    systemMode: game.systemMode,
    mapVisibility: game.mapVisibility,
    handMode: game.handMode,
    victoryPoints: game.victoryPoints,
    cardsEach: game.cardsEach,
    map: { link: writeSaved(sent), layoutSlug: game.layoutSlug, own: withoutBuild(game).map !== null, hidden, fits: fits(game) },
    speakerPlayerId: game.speakerPlayerId,
    build: viewBuild(game, actor),
    waitingFor: waitingFor(game),
    stage,
    minimumRanking: minimumRanking(game.players.length),
    factionIds: started ? listedFactions(game, catalogue) : [],
    colourIds: availableColours(game.expansionIds, game.players.length, catalogue),
    turnPlayerId: leftoverTurn(game)?.id ?? null,
    removedPlayersBans: bansPublic ? game.removedPlayersBans.map((b) => b.factionId) : [],
    isOrganiser: actor.organiser,
    players: bySeat.map((p) => {
      const settled = ready || (p.result !== null && p.result.colourId !== null)
      const pickPublic = settled && method === 'dealt_sets'
      const submission = stage === 'banning' ? p.ban : stage === 'ranking' ? p.ranking : stage === 'picking' ? (assigned ? p.result : p.pick) : null
      return {
        id: p.id,
        name: p.name,
        seat: seated ? p.seat : null,
        submitted: submission !== null,
        submittedByOrganiser: submission?.byOrganiser ?? false,
        joinedAfterBans: p.joinedAfterBans,
        ban: bansPublic && p.ban ? { factionId: p.ban.factionId, byOrganiser: p.ban.byOrganiser } : null,
        ranking: rankingsPublic ? p.ranking : null,
        set: method === 'dealt_sets' && (game.setsVisible || settled) ? p.dealt : null,
        result: resultsPublic || pickPublic || assigned ? p.result : null,
        colourRanking: (method === 'ban_rank' ? rankingsPublic : settled) ? p.colourIds : null,
      }
    }),
    me: me && {
      playerId: me.id,
      ban: me.ban && { factionId: me.ban.factionId },
      ranking: me.ranking?.factionIds ?? null,
      colourRanking: me.colourIds,
      set: me.dealt,
      pick: me.pick?.factionId ?? null,
    },
  }
}

function listedFactions(game: Game, catalogue: Catalogue): string[] {
  if (game.method === 'ban_rank') return rankableForStage(game, catalogue)
  if (game.method === 'assigned') return factionPool(game.expansionIds, catalogue)
  return []
}

function rankableForStage(game: Game, catalogue: Catalogue): string[] {
  if (game.stage === 'leftover') return leftoverFactions(game, catalogue)
  if (game.stage !== 'banning') return rankableFactions(game, catalogue)
  return factionPool(game.expansionIds, catalogue)
}

export type GameView = ReturnType<typeof viewGame>
