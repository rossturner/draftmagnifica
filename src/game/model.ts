import type { listGames } from '../../worker/db/games.ts'
import type { GameView } from '../../worker/draft/view.ts'
import { cardsEach } from '../../worker/play/state.ts'
import { SPLICE_CARDS } from '../../worker/twilight/cards.ts'
import { copy } from '../copy.ts'
import { factionIcon } from '../factions/links.ts'
import { inSentence } from '../factions/names.ts'
import { kingIcon } from '../twilight/twilightModel.ts'

export type Game = GameView
export type GamePlayer = GameView['players'][number]
export type StepKey = 'bans' | 'factions' | 'choose' | 'assign' | 'referenceCards' | 'assignCards' | 'milty' | 'map' | 'splice' | 'gameDay'

export const drafting = (game: Game) => game.stage === 'banning' || game.stage === 'ranking' || game.stage === 'picking'

export const draftStages = ['banning', 'ranking', 'picking'] as const
export type DraftStage = (typeof draftStages)[number]
export const isDraftStage = (stage: Game['stage']): stage is DraftStage => (draftStages as readonly string[]).includes(stage)

export const assigning = (game: { method: Game['method'] | null; stage: Game['stage']; setup?: Game['setup']; mode?: Game['mode'] }) => game.setup !== 'milty' && game.mode !== 'twilight' && game.method === 'assigned' && game.stage === 'picking'

export const systemModeOf = (game: Pick<Game, 'setup' | 'systemMode'>) => (game.setup === 'milty' ? 'table' : game.systemMode)

export const mapFinished = ({ build }: Game) => !!build && !build.turn

const placingSystems = (game: Game) => systemModeOf(game) === 'players' && game.stage === 'ready' && !mapFinished(game)

export const buildingMap = (game: Game) => placingSystems(game) && !!game.build

export const hasPlacementChoice = ({ build }: Game) => !!build?.placements.some((p) => !p.automatic)

export const hasFinished = (player: GamePlayer) => player.submitted || !!player.result

export const myPlayer = (game: Game) => game.players.find((p) => p.id === game.me?.playerId) ?? null

export const playerIn = (game: Game, seat: number | undefined) => (seat === undefined ? undefined : game.players.find((p) => p.seat === seat + 1))

export const inTwilight = (game: Pick<Game, 'twilight'>) => game.twilight !== null

export const twilightOf = (game: Pick<Game, 'twilight'>) => game.twilight

export const playersLocked = (game: Pick<Game, 'setup' | 'twilight' | 'stage'>) => (game.setup === 'milty' || inTwilight(game)) && game.stage !== 'setting_up'

export const bansShown = (game: Pick<Game, 'setup' | 'milty' | 'twilight' | 'method'>) => miltyOf(game)?.bans ?? (!inTwilight(game) && game.method === 'ban_rank')

export const seatsFromReveal = (game: Pick<Game, 'twilight'>) => inTwilight(game)

type ListedPhase = NonNullable<Awaited<ReturnType<typeof listGames>>[number]['twilightPhase']>

export const listedStep = (game: { stage: Game['stage']; setup: Game['setup']; mode: Game['mode']; twilightPhase: ListedPhase | null }) =>
  game.mode === 'twilight' && game.twilightPhase ? copy.games.twilightStep[game.twilightPhase] : (game.setup === 'milty' ? copy.games.miltyStep : copy.games.step)[game.stage]

export const listedInStep = (game: { stage: Game['stage']; twilightPhase: ListedPhase | null }, waitingStages: readonly Game['stage'][]) =>
  game.twilightPhase === 'splice' || game.twilightPhase === 'starting' || (waitingStages.includes(game.stage) && game.twilightPhase !== 'cards')

export const listedSettingUp = (game: { twilightPhase: ListedPhase | null }) => game.twilightPhase !== null

const splicePhases = ['splice', 'starting', 'done'] as const

export const startsBeforeCards = (game: Pick<Game, 'twilight'>) => !!game.twilight?.phase && game.twilight.phase !== 'done'

export const spliceBegun = (game: Pick<Game, 'twilight'>) => !!game.twilight?.phase && (splicePhases as readonly string[]).includes(game.twilight.phase)

export const choosingNow = (game: Game) => !!game.twilight && game.twilight.choosing.includes(game.me?.playerId ?? '')

export const emblemFor = ({ kingId, factionId }: { kingId?: string | null; factionId?: string | null }): string | null => (kingId ? kingIcon(kingId) : factionId ? factionIcon(factionId) : null)
export const emblemOf = (player: GamePlayer): string | null => emblemFor(player.result ?? {})

export const hasEdicts = (game: Pick<Game, 'mode'>) => game.mode === 'twilight'

export const miltyOf = (game: Pick<Game, 'setup' | 'milty'>) => (game.setup === 'milty' ? game.milty : null)
export const bySeat = <P extends { seat: number | null }>(players: readonly P[]) => [...players].sort((a, b) => (a.seat ?? 0) - (b.seat ?? 0))

export const byTotal = (game: Game) => bySeat(game.players).sort((a, b) => (game.play?.totals[b.id] ?? 0) - (game.play?.totals[a.id] ?? 0))

export const tokensOf = (play: { speaker: string | null; tyrant: string | null }, id: string) => [play.speaker === id && copy.play.speaker, play.tyrant === id && copy.play.tyrant].filter(Boolean).join(copy.symbols.separator)

export const playerName = (game: Game, playerId: string | null) => game.players.find((p) => p.id === playerId)?.name ?? ''

export const cardsChosen = (game: Game) => (playerId: string) => game.play!.cards.filter((c) => c.chooser === playerId).length

export function canChoose(game: Game, playerId: string): boolean {
  const chose = cardsChosen(game)
  return chose(playerId) < cardsEach(game.players.length) && chose(playerId) <= Math.min(...game.players.map((p) => chose(p.id)))
}

function twilightReadyStatus(game: Game, phase: string | null | undefined): { label: string; mine: boolean } {
  const s = copy.game.status
  const me = myPlayer(game)
  if (placingSystems(game)) {
    if (!game.build) return { label: s.mapNotStarted, mine: false }
    const mine = (!!me && game.build.turn?.playerId === me.id) || choosingNow(game)
    return { label: mine ? s.yourTurn : phase === 'map' ? s.waitingForOne : s.waitingForOthers, mine }
  }
  if (phase === 'map') return { label: s.mapNotFinished, mine: false }
  if (phase === 'splice' || phase === 'starting') return { label: choosingNow(game) ? s.yourTurn : s.waitingForOthers, mine: choosingNow(game) }
  return { label: s.ready, mine: false }
}

export function statusOf(game: Game): { label: string; mine: boolean } {
  const s = copy.game.status
  const me = myPlayer(game)
  if (assigning(game)) return { label: s.assigning, mine: false }
  const phase = game.twilight?.phase
  if (inTwilight(game) && game.stage === 'ready') return twilightReadyStatus(game, phase)
  if (inTwilight(game) && game.stage === 'picking' && phase !== 'picks') return { label: choosingNow(game) ? s.yourTurn : s.waitingForOthers, mine: choosingNow(game) }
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

type Step = { key: StepKey; title: string; summary: string; now?: string }

function afterDraft(game: Game, steps: Step[] = []): { last: Step[]; mapDone: number } {
  const t = copy.game.step
  const withMap = systemModeOf(game) === 'players'
  const stopped = !!game.build && game.build.position < game.build.total
  return {
    last: [...(withMap ? [{ key: 'map' as const, title: t.map, summary: stopped ? t.mapStopped : t.mapComplete }] : []), ...steps, { key: 'gameDay', title: t.gameDay, summary: '' }],
    mapDone: withMap && mapFinished(game) ? 1 : 0,
  }
}

function spliceNumber(game: Game): string {
  const t = copy.game.step
  const mine = game.twilight?.me
  if (game.twilight?.phase === 'map') return t.spliceMap
  if (mine?.splice?.hand) return t.spliceCard(mine.splice.kept.length + 1, SPLICE_CARDS)
  return game.twilight?.phase === 'starting' ? t.startingNow : ''
}

function twilightSteps(game: Game): { last: Step[]; at: number; also?: number } {
  const t = copy.game.step
  const { last } = afterDraft(game, [{ key: 'splice', title: t.splice, summary: t.startingDone, now: spliceNumber(game) }])
  const withMap = systemModeOf(game) === 'players'
  const spliceAt = withMap ? 3 : 2
  const phase = game.twilight?.phase
  if (game.stage === 'setting_up') return { last, at: -1 }
  if (game.stage === 'picking') return { last, at: phase === 'assign' ? 1 : 0 }
  if (phase === 'map') return { last, at: withMap ? 2 : spliceAt }
  const also = withMap && placingSystems(game) ? 2 : undefined
  return { last, at: phase === 'done' ? spliceAt + 1 : spliceAt, also }
}

export function stepsOf(game: Game, cardName: (card: string) => string = (card) => card): { steps: Step[]; at: number; also?: number } {
  const t = copy.game.step
  if (game.mode === 'twilight') {
    const { last, at, also } = twilightSteps(game)
    const mine = game.twilight?.me
    if (game.setup === 'milty') return { at, also, steps: [{ key: 'milty', title: t.miltyCards, summary: t.miltyDone }, { key: 'assignCards', title: t.assignCardsMilty, summary: t.cardsRevealed }, ...last] }
    const first = { key: 'referenceCards' as const, title: t.referenceCards, summary: mine ? t.yourCards(mine.kept.map((kept) => cardName(kept.card))) : t.cardsChosen, now: mine?.hand ? t.cardNumber(mine.kept.length + 1) : '' }
    return { at, also, steps: [first, { key: 'assignCards', title: t.assignCards, summary: t.cardsRevealed }, ...last] }
  }
  if (game.setup === 'milty') {
    const banned = new Set(game.players.flatMap((p) => (p.ban?.factionId ? [p.ban.factionId] : [])))
    const bans = game.milty!.bans
    const at = { setting_up: -1, banning: 0, picking: bans ? 1 : 0, ready: bans ? 2 : 1 }[game.stage as 'setting_up' | 'banning' | 'picking' | 'ready'] ?? 0
    return { at, steps: [...(bans ? [{ key: 'bans' as const, title: t.bans, summary: t.banned(banned.size) }] : []), { key: 'milty', title: t.milty, summary: t.miltyDone }, { key: 'gameDay', title: t.gameDay, summary: '' }] }
  }
  const { last, mapDone } = afterDraft(game)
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
