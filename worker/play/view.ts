import type { Game } from '../draft/model.ts'
import { strategyCardsFor } from './cards.ts'
import type { LawInPlay, Phase, Point, RecordPlayer, RevealedObjective, TurnEntry } from './model.ts'
import { custodiansTaken, nextChooser, playState, totals, turnOrder, votingOrder } from './state.ts'

export function viewPlay(game: Game) {
  const state = playState(game)
  if (!state) return null
  const cards = strategyCardsFor(game.players.length)
  return {
    counter: game.playCounter,
    round: state.round,
    phase: state.phase,
    speaker: state.speaker,
    victoryPoints: game.victoryPoints,
    cards: cards.map((id, i) => {
      const held = state.holdings.find((h) => h.card === id)
      return { id, number: i + 1, holder: held?.holder ?? null, chooser: held?.chooser ?? null, goods: state.goods[id] ?? 0 }
    }),
    chooser: state.phase === 'strategy' ? nextChooser(game, state) : null,
    receiverNeeded: state.laws.some((l) => l.id === 'checks-and-balances'),
    acting: state.acting,
    passed: state.passed,
    zero: state.zero,
    naalu: game.players.some((p) => p.result?.factionId === 'naalu-collective'),
    turnOrder: turnOrder(game, state),
    votingOrder: votingOrder(game, state),
    objectives: state.objectives,
    secrets: state.secrets,
    laws: state.laws,
    points: state.points,
    totals: totals(game, state),
    custodiansTaken: custodiansTaken(state),
    canGoBack: state.ended.length > 0,
    winner: state.winner,
    history: game.records.map((r) => ({ position: r.position, kind: r.kind, card: r.card, fromCard: r.fromCard, description: r.description, refersTo: r.refersTo, players: r.players, recordedByName: r.recordedByName, byOrganiser: r.recordedBy === null, recordedAt: r.recordedAt })),
  }
}

export type PlayView = NonNullable<ReturnType<typeof viewPlay>>
export const everyonePassed = ({ turnOrder, passed }: Pick<PlayView, 'turnOrder' | 'passed'>) => turnOrder.length > 0 && turnOrder.every((t) => passed.includes(t.playerId))

export function viewScreen(game: Game, play: PlayView | null = viewPlay(game)) {
  const { history: _, ...shown } = play ?? { history: null }
  return {
    version: game.version,
    started: play !== null,
    players: [...game.players].sort((a, b) => a.seat - b.seat).map((p) => ({ id: p.id, name: p.name, seat: p.seat, factionId: play ? (p.result?.factionId ?? null) : null, colourId: play ? (p.result?.colourId ?? null) : null })),
    play: play ? (shown as Omit<PlayView, 'history'>) : null,
  }
}

export type ScreenView = ReturnType<typeof viewScreen>
export type { LawInPlay, Phase, Point, RecordPlayer, RevealedObjective, TurnEntry }
