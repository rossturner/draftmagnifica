import { factionPool, MAX_PLAYERS, MIN_PLAYERS, maxPlayers, maxSetSize } from '../../worker/draft/limits.ts'
import { defaultLayout, expansionsIn } from '../../worker/draft/map.ts'
import type { Catalogue, ColourMode, Dealing, HandMode, LayoutChoice, MapVisibility, Method, Mode, OrderMode, SeatMode, Setup, SliceSource, SpeakerMode, SystemMode } from '../../worker/draft/model.ts'
import type { GameView } from '../../worker/draft/view.ts'
import { boards } from '../../worker/map/boards.ts'
import { enoughTiles } from '../../worker/map/build.ts'
import { readSaved } from '../../worker/map/link.ts'
import type { Space } from '../../worker/map/spaces.ts'
import { miltyPlayers } from '../../worker/milty/slots.ts'
import type { SliceRules } from '../../worker/milty/rules.ts'
import { type Style, styleFits, usualRulesFor } from '../../worker/milty/styles.ts'
import { maxSlices } from '../../worker/milty/tiers.ts'
import { writeSlices } from '../../worker/milty/paste.ts'
import { maxPacks } from '../../worker/twilight/draft.ts'
import { copy } from '../copy.ts'

export interface FormValues {
  title: string
  dateKind: 'day' | 'month' | 'none'
  day: string
  month: string
  note: string
  expansionIds: string[]
  players: { key: string; id: string | null; name: string }[]
  method: Method
  setSize: number | null
  setsVisible: boolean
  seatMode: SeatMode
  speakerMode: SpeakerMode
  colourMode: ColourMode
  systemMode: SystemMode
  mapVisibility: MapVisibility
  handMode: HandMode
  layout: LayoutChoice
  layoutChanged: boolean
  setup: Setup
  style: Style
  sliceCount: number | null
  poolSize: number | null
  miltyBans: boolean
  source: SliceSource
  pasted: string
  orderMode: OrderMode
  rules: SliceRules
  mode: Mode
  dealing: Dealing
  packCount: number | null
}

export type FormErrors = Partial<Record<'title' | 'plannedDate' | 'note' | 'players' | 'setSize' | 'layout' | 'pasted' | 'count' | 'packCount' | 'sliceCount' | 'poolSize' | 'rules' | 'setup', string>> & {
  names?: Record<string, string>
}

let rows = 0
export const newRow = (id: string | null = null, name = '') => ({ key: id ?? `new-${++rows}`, id, name })

export const blank: FormValues = {
  title: '',
  dateKind: 'none',
  day: '',
  month: '',
  note: '',
  expansionIds: ['pok', 'te'],
  players: [newRow(), newRow(), newRow()],
  method: 'dealt_sets',
  setSize: null,
  setsVisible: true,
  seatMode: 'random',
  speakerMode: 'random',
  colourMode: 'faction',
  systemMode: 'players',
  mapVisibility: 'start',
  handMode: 'kept',
  layout: { slug: null, link: null },
  layoutChanged: false,
  setup: 'standard',
  style: 'milty',
  sliceCount: null,
  poolSize: null,
  miltyBans: false,
  source: 'random',
  pasted: '',
  orderMode: 'random',
  rules: usualRulesFor.milty,
  mode: 'standard',
  dealing: 'even',
  packCount: null,
}

export function fromGame(game: GameView): FormValues {
  const date = game.plannedDate
  return {
    title: game.title,
    dateKind: !date ? 'none' : date.length === 7 ? 'month' : 'day',
    day: date?.length === 10 ? date : '',
    month: date?.length === 7 ? date : '',
    note: game.note,
    expansionIds: game.expansionIds,
    players: game.players.map((p) => newRow(p.id, p.name)),
    method: game.method,
    setSize: game.setSize,
    setsVisible: game.setsVisible ?? true,
    seatMode: game.seatMode,
    speakerMode: game.speakerMode,
    colourMode: game.colourMode,
    systemMode: game.systemMode,
    mapVisibility: game.mapVisibility,
    handMode: game.handMode,
    layout: { slug: game.map.own ? null : game.map.layoutSlug, link: game.map.own ? game.map.link : null },
    layoutChanged: false,
    setup: game.setup,
    style: game.milty?.style ?? 'milty',
    sliceCount: game.milty?.sliceCount ?? null,
    poolSize: game.milty?.poolSize ?? null,
    miltyBans: game.milty?.bans ?? false,
    source: game.milty?.source ?? 'random',
    pasted: game.milty?.source === 'pasted' ? writeSlices(game.milty.slices) : '',
    orderMode: game.milty?.orderMode ?? 'random',
    rules: game.milty?.rules ?? usualRulesFor[game.milty?.style ?? 'milty'],
    mode: game.mode,
    dealing: game.twilight?.dealing ?? 'even',
    packCount: game.twilight?.packCount ?? null,
  }
}

export const speakerFor = (values: FormValues): SpeakerMode =>
  (values.speakerMode === 'draft' && values.method !== 'ban_rank') || (values.speakerMode === 'table' && values.systemMode === 'players') ? 'random' : values.speakerMode

export const colourFor = (values: FormValues): ColourMode =>
  values.colourMode === 'players' && values.method === 'assigned' ? 'faction' : values.colourMode

export const miltyFits = (values: FormValues): 'pok' | 'players' | 'te' | null =>
  !values.expansionIds.includes('pok') ? 'pok' : !miltyPlayers(values.players.length) ? 'players' : values.players.length === 4 && !values.expansionIds.includes('te') ? 'te' : null

export type SetupCard = 'standard' | 'milty' | 'twilight' | 'twilightMilty'

export const setupCard = (values: FormValues): SetupCard => (values.mode === 'twilight' ? (values.setup === 'milty' ? 'twilightMilty' : 'twilight') : values.setup)

export const twilightNeed = (values: FormValues, setup: Setup): 'te' | 'pok' | 'players' | null =>
  !values.expansionIds.includes('te') ? 'te' : setup === 'milty' ? miltyFits(values) : values.players.length < 3 || values.players.length > 8 ? 'players' : null

export const maxSlicesFor = (values: FormValues) => maxSlices(expansionsIn(values), values.style, values.players.length)

export const sliceCountFor = (values: FormValues) => values.sliceCount ?? values.players.length + 1

export const maxPoolFor = (values: FormValues, catalogue: Catalogue) => factionPool(values.expansionIds, catalogue).length

export const poolSizeFor = (values: FormValues) => (values.mode === 'twilight' ? null : values.poolSize) ?? values.players.length + 3

export const maxPacksFor = (values: FormValues) => maxPacks(values.expansionIds)

export const styleNeed = (values: FormValues): 'players' | null =>
  values.style === 'nucleus' && !styleFits('nucleus', values.players.length) ? 'players' : null

export function maxDealt(values: FormValues, catalogue: Catalogue): number {
  return maxSetSize(values.expansionIds, Math.max(values.players.length, 1), catalogue)
}

export function setSizeFor(values: FormValues, catalogue: Catalogue | undefined): number {
  if (values.setSize !== null) return values.setSize
  return catalogue ? Math.max(2, Math.min(3, maxDealt(values, catalogue))) : 3
}

export function chosenLayout({ slug, link }: LayoutChoice, players: number, expansionIds: readonly string[]) {
  const own = link === null ? null : readSaved(link)
  const listed = boards.filter((board) => board.seats === players)
  const board = own ? undefined : (listed.find((b) => b.slug === slug) ?? defaultLayout(players, expansionIds))
  const spaces: Space[] = own?.map.spaces ?? board?.spaces ?? []
  const homes = spaces.filter((s) => s.kind === 'home').length
  return { own, listed, board, spaces, tiles: own?.map.tiles ?? {}, homes, fits: homes === players }
}

export type SettledLayout = { slug: string | null; players: number }

export function movedLayout(settled: SettledLayout | null, layout: LayoutChoice, players: number, expansionIds: readonly string[]): boolean {
  const { board } = chosenLayout(layout, players, expansionIds)
  return settled !== null && board !== undefined && (players !== settled.players || (settled.slug !== null && board.slug !== settled.slug))
}

export const settleExpansions = (settled: SettledLayout | null, { layout, players, expansionIds }: FormValues): SettledLayout | null =>
  settled && !movedLayout(settled, layout, players.length, expansionIds) ? { ...settled, slug: layout.slug } : settled

export function withPlayers(values: FormValues, players: FormValues['players']): FormValues {
  const { slug } = values.layout
  if (slug === null || boards.some((board) => board.slug === slug && board.seats === players.length)) return { ...values, players }
  return { ...values, players, layout: { slug: null, link: null }, layoutChanged: true }
}

export function layoutError(values: Pick<FormValues, 'layout' | 'systemMode' | 'expansionIds'> & { players: readonly unknown[] }): string | undefined {
  const { spaces } = chosenLayout(values.layout, values.players.length, values.expansionIds)
  if (values.systemMode !== 'players' || spaces.length === 0) return undefined
  const systems = spaces.filter((s) => s.kind === 'system').length
  if (systems < values.players.length) return copy.form.errors.fewSystems
  return enoughTiles(systems, expansionsIn(values)) ? undefined : copy.form.errors.fewTiles
}

export function check(values: FormValues, catalogue: Catalogue | undefined): FormErrors {
  const errors: FormErrors = {}
  const e = copy.form.errors
  const title = values.title.trim()
  if (!title) errors.title = e.title
  else if (title.length > 100) errors.title = e.titleLong
  if (values.note.trim().length > 1000) errors.note = e.noteLong
  if (values.dateKind === 'day' && !/^\d{4}-\d{2}-\d{2}$/.test(values.day)) errors.plannedDate = e.date
  if (values.dateKind === 'month' && !/^\d{4}-(0[1-9]|1[0-2])$/.test(values.month)) errors.plannedDate = e.month
  const names: Record<string, string> = {}
  for (const player of values.players) {
    const name = player.name.trim()
    if (name.length > 40) names[player.key] = e.nameLong
  }
  if (Object.keys(names).length > 0) errors.names = names
  const count = values.players.length
  if (count < MIN_PLAYERS) errors.players = e.tooFew
  else if (count > MAX_PLAYERS) errors.players = e.tooMany
  else if (count > maxPlayers(values.expansionIds)) errors.players = count === 9 ? e.needsTe : e.needsPok
  if (values.mode === 'standard' && values.setup !== 'milty' && values.method === 'dealt_sets' && catalogue) {
    const max = maxDealt(values, catalogue)
    const size = setSizeFor(values, catalogue)
    if (max >= 2 && (!Number.isInteger(size) || size < 2 || size > max)) errors.setSize = e.perPlayer(max)
  }
  if (values.mode === 'twilight') {
    if (twilightNeed(values, values.setup) !== null) errors.setup = copy.form.twilightGone(values.setup === 'milty')
    const most = maxPacksFor(values)
    const packs = values.packCount ?? count
    if (values.setup === 'milty' && (!Number.isInteger(packs) || packs < count || packs > most)) errors.packCount = copy.form.packsWrong(count, most)
  } else if (values.setup === 'milty' && miltyFits(values) !== null) errors.setup = copy.form.miltyGone
  if (!errors.setup && values.setup === 'milty' && styleNeed(values) !== null) errors.setup = copy.form.styleGone
  if (!errors.setup && values.setup === 'milty' && values.source === 'random') {
    const slices = sliceCountFor(values)
    const most = maxSlicesFor(values)
    if (!Number.isInteger(slices) || slices < count || slices > most) errors.sliceCount = copy.milty.slicesWrong(count, most)
  }
  if (!errors.setup && values.setup === 'milty' && values.mode === 'standard' && catalogue) {
    const pool = poolSizeFor(values)
    const most = maxPoolFor(values, catalogue)
    if (!Number.isInteger(pool) || pool < count || pool > most) errors.poolSize = copy.milty.poolWrong(count, most)
  }
  const layout = values.setup === 'milty' ? undefined : layoutError(values)
  if (layout) errors.layout = layout
  return errors
}

export const playerName = (name: string, index: number) => name.trim() || copy.form.player(index + 1)

export const detailsBody = (values: FormValues) => ({
  title: values.title.trim(),
  plannedDate: values.dateKind === 'day' ? values.day : values.dateKind === 'month' ? values.month : null,
  note: values.note.trim(),
})

export function toBody(values: FormValues, catalogue: Catalogue | undefined) {
  const twilight = values.mode === 'twilight'
  const selection = !twilight && values.method === 'dealt_sets'
  return {
    ...detailsBody(values),
    expansionIds: values.expansionIds,
    method: twilight ? ('ban_rank' as const) : values.method,
    setSize: selection ? setSizeFor(values, catalogue) : null,
    setsVisible: selection ? values.setsVisible : null,
    seatMode: values.mode === 'twilight' ? ('random' as const) : values.seatMode,
    colourMode: values.mode === 'twilight' || (values.setup === 'milty' && values.colourMode === 'players') ? ('faction' as const) : colourFor(values),
    speakerMode: values.mode === 'twilight' ? ('random' as const) : speakerFor(values),
    systemMode: values.systemMode,
    mapVisibility: values.mapVisibility,
    handMode: values.handMode,
    setup: values.setup,
    mode: values.mode,
    twilight: values.mode === 'twilight' ? { dealing: values.dealing, packCount: values.setup === 'milty' ? values.packCount : null } : null,
    milty:
      values.setup === 'milty'
        ? {
            style: values.style,
            sliceCount: sliceCountFor(values),
            poolSize: poolSizeFor(values),
            bans: values.mode === 'twilight' ? false : values.miltyBans,
            source: values.source,
            orderMode: values.orderMode,
            rules: values.rules,
          }
        : null,
    ...(values.setup === 'milty' && values.source === 'pasted' ? { pasted: values.pasted } : {}),
    ...(values.layoutChanged ? { layout: values.layout } : {}),
  }
}
