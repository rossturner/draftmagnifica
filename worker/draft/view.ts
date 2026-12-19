import { leftoverFactions, leftoverTurn, rankableFactions, type Actor } from './game.ts'
import { availableColours, factionPool, minimumRanking } from './limits.ts'
import type { Catalogue, Game } from './model.ts'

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

  return {
    id: game.id,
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
    speakerPlayerId: game.speakerPlayerId,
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
