import { usualOptions, writeSaved } from '../map/link.ts'
import { usualWeights } from '../map/value.ts'
import { leftoverFactions, leftoverTurn, rankableFactions, type Actor } from './game.ts'
import { availableColours, factionPool, minimumRanking } from './limits.ts'
import { fits, heldBy, lastChoice, savedOf, turnIn, turnOf, waitingFor, withoutBuild } from './map.ts'
import { type Catalogue, type Game, GameError, type Player } from './model.ts'
import { canTakeBack, miltySeat, pickTurn } from '../milty/draft.ts'
import { viewPlay } from '../play/view.ts'
import { inPlay } from '../play/locked.ts'
import { viewTwilight } from '../twilight/view.ts'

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
    canUndo: !inPlay(game) && last >= 0 && (actor.organiser || build.placements[last]!.playerId === actor.playerId),
  }
}

function viewMilty(game: Game, actor: Actor) {
  const state = game.draftState!
  const shown = game.stage !== 'setting_up' || actor.organiser
  return {
    ...game.milty!,
    slices: shown ? state.slices : [],
    fixed: shown ? state.fixed : {},
    pool: state.pool,
    order: state.order,
    picks: state.picks,
    turn: pickTurn(game),
    canTakeBack: canTakeBack(game, actor),
  }
}

export function viewGame(game: Game, actor: Actor, catalogue: Catalogue) {
  const { stage } = game
  const milty = game.setup === 'milty'
  const twilight = game.mode === 'twilight'
  const method = milty || twilight ? null : game.method
  const assigned = method === 'assigned'
  const started = stage !== 'setting_up'
  const ready = stage === 'ready'
  const bansPublic = (method === 'ban_rank' && started && stage !== 'banning') || (milty && started)
  const rankingsPublic = method === 'ban_rank' && ready
  const resultsPublic = (method === 'ban_rank' && (stage === 'leftover' || ready)) || (milty && ready) || (twilight && ready)
  const me = game.players.find((p) => p.id === actor.playerId) ?? null
  const seated = started || (!milty && game.seatMode === 'manual')
  const order = game.draftState?.order ?? []
  const picking = milty && started && !ready
  const bySeat = picking ? [...game.players].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)) : seated || milty ? [...game.players].sort((a, b) => a.seat - b.seat) : game.players
  const seatOf = (p: Player) => {
    if (twilight && !ready) return null
    if (!picking) return seated ? p.seat : null
    const seat = miltySeat(game, p.id)
    return seat === null ? null : seat + 1
  }

  const saved = savedOf(game)
  const hidden = !milty && game.systemMode === 'organiser' && game.mapVisibility === 'factions' && !game.mapRevealed && !actor.organiser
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
    method: game.method,
    setSize: game.setSize,
    setsVisible: game.setsVisible,
    seatMode: game.seatMode,
    colourMode: game.colourMode,
    speakerMode: game.speakerMode,
    systemMode: game.systemMode,
    mapVisibility: game.mapVisibility,
    handMode: game.handMode,
    setup: game.setup,
    mode: game.mode,
    twilight: viewTwilight(game, actor),
    milty: game.setup === 'milty' && game.milty && game.draftState ? viewMilty(game, actor) : null,
    victoryPoints: game.victoryPoints,
    map: { link: writeSaved(sent), layoutSlug: game.layoutSlug, own: !milty && withoutBuild(game).map !== null, hidden, fits: fits(game) },
    speakerPlayerId: milty && !ready ? null : game.speakerPlayerId,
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
      const submission = stage === 'banning' ? p.ban : stage === 'ranking' ? p.ranking : stage === 'picking' && !milty ? (assigned ? p.result : p.pick) : null
      return {
        id: p.id,
        name: p.name,
        seat: seatOf(p),
        submitted: submission !== null,
        submittedByOrganiser: submission?.byOrganiser ?? false,
        joinedAfterBans: p.joinedAfterBans,
        ban: bansPublic && p.ban ? { factionId: p.ban.factionId, byOrganiser: p.ban.byOrganiser } : null,
        ranking: rankingsPublic ? p.ranking : null,
        set: method === 'dealt_sets' && (game.setsVisible || settled) ? p.dealt : null,
        result: resultsPublic || pickPublic || assigned ? p.result : null,
        colourRanking: (method === 'ban_rank' ? rankingsPublic : settled && !milty) ? p.colourIds : null,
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
  if (game.mode === 'twilight') return []
  if (game.setup === 'milty') return game.stage === 'banning' ? factionPool(game.expansionIds, catalogue) : (game.draftState?.pool ?? [])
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
