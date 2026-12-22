import type { Actor } from '../draft/game.ts'
import type { Game } from '../draft/model.ts'
import { inPlay } from '../play/locked.ts'
import { assigning, isTwilight, keptBy, referenceTable } from './draft.ts'
import { type Keep, type Passed, passing } from './passing.ts'
import { spliceDone, splicePassing, startingDone } from './splice.ts'

const handView = (now: Passed, keeps: readonly Keep[], id: string) => ({
  hand: now.handOf(id),
  kept: now.keptBy(id).map((card) => ({ card, automatic: keeps.some((k) => k.card === card && k.madeBy === 'site') })),
})

export function phaseOf(game: Game, reference: Passed | null, spliced: Passed | null) {
  if (!isTwilight(game) || game.stage === 'setting_up') return null
  if (game.stage === 'picking') return assigning(game, reference) ? 'assign' as const : game.setup === 'milty' ? 'picks' as const : 'cards' as const
  if (!game.twilightState?.splice) return 'map' as const
  if (!spliceDone(game, spliced)) return 'splice' as const
  return startingDone(game, spliced) ? 'done' as const : 'starting' as const
}

const packView = (game: Game, id: string) => ({ hand: null, kept: keptBy(game, id).map((card) => ({ card, automatic: false })) })

export function viewTwilight(game: Game, actor: Actor) {
  if (!isTwilight(game)) return null
  const state = game.twilightState
  const milty = game.setup === 'milty'
  const reference = state && !milty ? passing(referenceTable(game), state.keeps) : null
  const spliced = splicePassing(game)
  const phase = phaseOf(game, reference, spliced)
  const submitted = Object.keys(state?.assignments ?? {})
  const splice = state?.splice
  const chosen = Object.keys(state?.starting ?? {})
  const without = (done: readonly string[]) => game.players.map((p) => p.id).filter((id) => !done.includes(id))
  const waiting = () => {
    switch (phase) {
      case 'cards': return reference!.choosing
      case 'assign': return without(submitted)
      case 'splice': return spliced!.choosing
      case 'starting': return without(chosen)
      default: return []
    }
  }
  const passed = phase === 'cards' ? reference : phase === 'splice' ? spliced : null
  const mine = state && game.players.find((p) => p.id === actor.playerId)
  return {
    ...game.twilight!,
    phase,
    choosing: waiting(),
    keptCounts: passed && Object.fromEntries(game.players.map((p) => [p.id, passed.keptBy(p.id).length])),
    submitted: phase === 'starting' || phase === 'done' ? chosen : submitted,
    objectives: state?.objectives ?? [],
    packs: milty && state ? state.hands : [] as string[][],
    revealed: game.stage === 'ready' ? state!.assignments : null,
    starting: startingDone(game, spliced) ? state!.starting : null,
    me: mine ? {
      ...(milty ? packView(game, mine.id) : handView(reference!, state.keeps, mine.id)),
      passesTo: reference?.nextAfter(mine.id) ?? null,
      assigned: state.assignments[mine.id] ?? null,
      kingIds: state.rankings[mine.id] ?? [],
      splice: spliced && !inPlay(game) ? handView(spliced, splice!.keeps, mine.id) : null,
      starting: inPlay(game) ? null : (state.starting[mine.id] ?? null),
    } : null,
  }
}
