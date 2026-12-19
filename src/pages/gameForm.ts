import type { Catalogue, ColourMode, Method, SeatMode, SpeakerMode } from '../../worker/draft/model.ts'
import { MAX_PLAYERS, MIN_PLAYERS, maxPlayers, maxSetSize } from '../../worker/draft/limits.ts'
import type { GameView } from '../../worker/draft/view.ts'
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
}

export type FormErrors = Partial<Record<'title' | 'plannedDate' | 'note' | 'players' | 'setSize', string>> & {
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
  }
}

export const speakerFor = (values: FormValues): SpeakerMode =>
  values.speakerMode === 'draft' && values.method !== 'ban_rank' ? 'random' : values.speakerMode

export const colourFor = (values: FormValues): ColourMode =>
  values.colourMode === 'players' && values.method === 'assigned' ? 'faction' : values.colourMode

export function maxDealt(values: FormValues, catalogue: Catalogue): number {
  return maxSetSize(values.expansionIds, Math.max(values.players.length, 1), catalogue)
}

export function setSizeFor(values: FormValues, catalogue: Catalogue | undefined): number {
  if (values.setSize !== null) return values.setSize
  return catalogue ? Math.max(2, Math.min(3, maxDealt(values, catalogue))) : 3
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
  if (values.method === 'dealt_sets' && catalogue) {
    const max = maxDealt(values, catalogue)
    const size = setSizeFor(values, catalogue)
    if (max >= 2 && (!Number.isInteger(size) || size < 2 || size > max)) errors.setSize = e.perPlayer(max)
  }
  return errors
}

export const playerName = (name: string, index: number) => name.trim() || copy.form.player(index + 1)

export const detailsBody = (values: FormValues) => ({
  title: values.title.trim(),
  plannedDate: values.dateKind === 'day' ? values.day : values.dateKind === 'month' ? values.month : null,
  note: values.note.trim(),
})

export function toBody(values: FormValues, catalogue: Catalogue | undefined) {
  const selection = values.method === 'dealt_sets'
  return {
    ...detailsBody(values),
    expansionIds: values.expansionIds,
    method: values.method,
    setSize: selection ? setSizeFor(values, catalogue) : null,
    setsVisible: selection ? values.setsVisible : null,
    seatMode: values.seatMode,
    colourMode: colourFor(values),
    speakerMode: speakerFor(values),
  }
}
