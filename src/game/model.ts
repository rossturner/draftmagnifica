import type { GameView } from '../../worker/draft/view.ts'
import { cardsEach } from '../../worker/play/state.ts'
import { copy } from '../copy.ts'
import { inSentence } from '../factions/names.ts'

export type Game = GameView
export type GamePlayer = GameView['players'][number]
export type StepKey = 'bans' | 'factions' | 'choose' | 'assign' | 'milty' | 'map' | 'gameDay'

export const drafting = (game: Game) => game.stage === 'banning' || game.stage === 'ranking' || game.stage === 'picking'

export const draftStages = ['banning', 'ranking', 'picking'] as const
export type DraftStage = (typeof draftStages)[number]
export const isDraftStage = (stage: Game['stage']): stage is DraftStage => (draftStages as readonly string[]).includes(stage)

export const assigning = (game: { method: Game['method'] | null; stage: Game['stage']; setup?: Game['setup'] }) => game.setup !== 'milty' && game.method === 'assigned' && game.stage === 'picking'

export const systemModeOf = (game: Pick<Game, 'setup' | 'systemMode'>) => (game.setup === 'milty' ? 'table' : game.systemMode)

export const mapFinished = ({ build }: Game) => !!build && !build.turn

const placingSystems = (game: Game) => systemModeOf(game) === 'players' && game.stage === 'ready' && !mapFinished(game)

export const buildingMap = (game: Game) => placingSystems(game) && !!game.build

export const hasPlacementChoice = ({ build }: Game) => !!build?.placements.some((p) => !p.automatic)

export const hasFinished = (player: GamePlayer) => player.submitted || !!player.result

export const myPlayer = (game: Game) => game.players.find((p) => p.id === game.me?.playerId) ?? null

export const playerIn = (game: Game, seat: number | undefined) => (seat === undefined ? undefined : game.players.find((p) => p.seat === seat + 1))

export const miltyOf = (game: Pick<Game, 'setup' | 'milty'>) => (game.setup === 'milty' ? game.milty : null)
export const bySeat = <P extends { seat: number | null }>(players: readonly P[]) => [...players].sort((a, b) => (a.seat ?? 0) - (b.seat ?? 0))

export const byTotal = (game: Game) => bySeat(game.players).sort((a, b) => (game.play?.totals[b.id] ?? 0) - (game.play?.totals[a.id] ?? 0))

export const playerName = (game: Game, playerId: string | null) => game.players.find((p) => p.id === playerId)?.name ?? ''

export const cardsChosen = (game: Game) => (playerId: string) => game.play!.cards.filter((c) => c.chooser === playerId).length

export function canChoose(game: Game, playerId: string): boolean {
  const chose = cardsChosen(game)
  return chose(playerId) < cardsEach(game.players.length) && chose(playerId) <= Math.min(...game.players.map((p) => chose(p.id)))
}

export function statusOf(game: Game): { label: string; mine: boolean } {
  const s = copy.game.status
  const me = myPlayer(game)
  if (assigning(game)) return { label: s.assigning, mine: false }
  if (game.setup === 'milty' && game.stage === 'picking') {
    const mine = !!me && game.milty?.turn?.playerId === me.id
    return { label: mine ? s.yourTurn : s.waitingForOne, mine }
  }
  if (placingSystems(game)) {
    if (!game.build) return { label: s.mapNotStarted, mine: false }
    const mine = !!me && game.build.turn?.playerId === me.id
    return { label: mine ? s.yourTurn : s.waitingForOne, mine }
  }
  if (!me) {
    return { label: game.stage === 'setting_up' ? s.notStarted : game.stage === 'ready' ? s.ready : s.underWay, mine: false }
  }
  if (game.stage === 'setting_up') return { label: s.notStartedYet, mine: false }
  if (game.stage === 'ready') return { label: s.ready, mine: false }
  if (game.stage === 'leftover') {
    const mine = game.turnPlayerId === me.id
    return { label: mine ? s.yourTurn : s.waitingForOne, mine }
  }
  return me.submitted || me.result ? { label: s.waitingForOthers, mine: false } : { label: s.yourTurn, mine: true }
}

type Step = { key: StepKey; title: string; summary: string }

export function stepsOf(game: Game): { steps: Step[]; at: number } {
  const t = copy.game.step
  if (game.setup === 'milty') {
    const banned = new Set(game.players.flatMap((p) => (p.ban?.factionId ? [p.ban.factionId] : [])))
    const bans = game.milty!.bans
    const at = { setting_up: -1, banning: 0, picking: bans ? 1 : 0, ready: bans ? 2 : 1 }[game.stage as 'setting_up' | 'banning' | 'picking' | 'ready'] ?? 0
    return { at, steps: [...(bans ? [{ key: 'bans' as const, title: t.bans, summary: t.banned(banned.size) }] : []), { key: 'milty', title: t.milty, summary: t.miltyDone }, { key: 'gameDay', title: t.gameDay, summary: '' }] }
  }
  const withMap = systemModeOf(game) === 'players'
  const stopped = !!game.build && game.build.position < game.build.total
  const last: Step[] = [...(withMap ? [{ key: 'map' as const, title: t.map, summary: stopped ? t.mapStopped : t.mapComplete }] : []), { key: 'gameDay', title: t.gameDay, summary: '' }]
  const mapDone = withMap && mapFinished(game) ? 1 : 0
  if (game.method !== 'ban_rank') {
    const at = { setting_up: -1, picking: 0, ready: 1 + mapDone }[game.stage as 'setting_up' | 'picking' | 'ready'] ?? 0
    const first = game.method === 'assigned' ? { key: 'assign' as const, title: t.assign } : { key: 'choose' as const, title: t.choose }
    return {
      at,
      steps: [
        { ...first, summary: t.assigned },
        ...last,
      ],
    }
  }
  const banned = new Set([...game.players.flatMap((p) => (p.ban?.factionId ? [p.ban.factionId] : [])), ...game.removedPlayersBans])
  const at = { setting_up: -1, banning: 0, ranking: 1, leftover: 1, picking: 1, ready: 2 + mapDone }[game.stage]
  return {
    at,
    steps: [
      { key: 'bans', title: t.bans, summary: t.banned(banned.size) },
      { key: 'factions', title: t.factions, summary: t.assigned },
      ...last,
    ],
  }
}

const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
export const numberWord = (count: number) => words[count] ?? String(count)

export function ordinal(place: number): string {
  const tens = place % 100
  const suffix = tens >= 11 && tens <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][place % 10] ?? 'th')
  return `${place}${suffix}`
}

export function seatLabel(game: Game, player: GamePlayer, names: { faction: string | null; colour: string | null }): string {
  const t = copy.game.table
  const you = player.id === game.me?.playerId
  const done = player.submitted || !!player.result?.factionId
  return [
    t.seat(player.seat!, player.name + (you ? t.you : '')),
    ...(assigning(game) ? (done ? [] : [t.noFaction]) : drafting(game) && game.setup !== 'milty' ? [done ? t.finished : t.stillTo] : []),
    ...(names.faction ? [inSentence(names.faction)] : []),
    ...(names.colour ? [names.colour.toLowerCase()] : []),
    ...(game.speakerPlayerId === player.id ? [t.speaker] : []),
  ].join(', ')
}

export function onlyOneLeft(game: Game, playerId: string): boolean {
  const waiting = game.players.filter((p) => !hasFinished(p))
  return waiting.length === 1 && waiting[0]!.id === playerId
}
