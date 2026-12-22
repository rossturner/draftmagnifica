import type { Game } from '../draft/model.ts'
import { strategyCardsFor } from './cards.ts'
import type { LawInPlay, Phase, Point, RecordPlayer, RevealedObjective, TurnEntry } from './model.ts'
import { custodiansTaken, nextChooser, playStates, telepathicHolder, totals, turnOrder, votingOrder } from './state.ts'

export function viewPlay(game: Game) {
  const states = playStates(game)
  if (!states) return null
  const state = states.at(-1)!
  const back = state.ended.at(-1)
  const cards = strategyCardsFor(game.players.length, game.mode)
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
    naalu: !!telepathicHolder(game, state) || game.players.some((p) => p.result?.factionId === 'naalu-collective'),
    turnOrder: turnOrder(game, state),
    votingOrder: votingOrder(game, state),
    objectives: state.objectives,
    secrets: state.secrets,
    laws: state.laws,
    tyrant: state.tyrant,
    edicts: state.edicts.map((e) => ({ ...e, active: e.id === 'censure' && !state.ended.slice(e.at).some((s) => s.phase === 'status') })),
    held: state.held,
    points: state.points,
    totals: totals(game, state),
    custodiansTaken: custodiansTaken(state),
    backTo: back ? { round: back.round, phase: back.phase } : null,
    winner: state.winner,
    history: game.records.map((r, i) => ({ position: r.position, round: states[i + 1]!.round, phase: states[i + 1]!.phase, holder: r.kind === 'giveBack' ? (states[i]!.holdings.find((h) => h.card === r.card)?.holder ?? null) : null, kind: r.kind, card: r.card, fromCard: r.fromCard, description: r.description, refersTo: r.refersTo, players: r.players, recordedByName: r.recordedByName, byOrganiser: r.recordedBy === null, recordedAt: r.recordedAt })),
  }
}

export type PlayView = NonNullable<ReturnType<typeof viewPlay>>
export const everyonePassed = ({ turnOrder, passed }: Pick<PlayView, 'turnOrder' | 'passed'>) => turnOrder.length > 0 && turnOrder.every((t) => passed.includes(t.playerId))

export function viewScreen(game: Game, play: PlayView | null = viewPlay(game)) {
  const { history: _, ...shown } = play ?? { history: null }
  return {
    version: game.version,
    mode: game.mode,
    started: play !== null,
    players: [...game.players].sort((a, b) => a.seat - b.seat).map((p) => ({ id: p.id, name: p.name, seat: (game.setup === 'milty' || game.mode === 'twilight') && game.stage !== 'ready' ? null : p.seat, factionId: play ? (p.result?.factionId ?? null) : null, kingId: play ? (p.result?.kingId ?? null) : null, colourId: play ? (p.result?.colourId ?? null) : null })),
    play: play ? (shown as Omit<PlayView, 'history'>) : null,
  }
}

export type ScreenView = ReturnType<typeof viewScreen>
export type { LawInPlay, Phase, Point, RecordPlayer, RevealedObjective, TurnEntry }
