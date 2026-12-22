import type { Saved } from '../map/link.ts'
import type { SliceRules } from '../milty/rules.ts'
import type { Style } from '../milty/styles.ts'
import type { PlayRecord } from '../play/model.ts'
import type { Keep } from '../twilight/passing.ts'

export type Stage = 'setting_up' | 'banning' | 'ranking' | 'leftover' | 'picking' | 'ready'
export type Method = 'ban_rank' | 'dealt_sets' | 'assigned'
export type SeatMode = 'manual' | 'random'
export type ColourMode = 'faction' | 'players' | 'random'
export type SpeakerMode = 'organiser' | 'random' | 'draft' | 'table'
export type SystemMode = 'table' | 'organiser' | 'players'
export type MapVisibility = 'start' | 'factions'
export type HandMode = 'kept' | 'passed'
export type Setup = 'standard' | 'milty'
export type SliceSource = 'random' | 'pasted'
export type OrderMode = 'random' | 'manual'
export type Mode = 'standard' | 'twilight'
export type Dealing = 'even' | 'random'

export interface TwilightSettings {
  dealing: Dealing
  packCount: number | null
}

export interface Assigned {
  priority: string
  home: string
  units: string
}

export interface Twilight {
  order: string[]
  hands: string[][]
  keeps: Keep[]
  assignments: Record<string, Assigned>
  rankings: Record<string, string[]>
  objectives: string[]
  splice: { hands: string[][]; keeps: Keep[] } | null
  starting: Record<string, string[]>
}

export interface MiltySettings {
  style: Style
  sliceCount: number
  poolSize: number
  bans: boolean
  source: SliceSource
  orderMode: OrderMode
  rules: SliceRules
}

export type MiltyPickInput = { kind: 'faction'; factionId: string } | { kind: 'slice'; slice: number } | { kind: 'seat'; seat: number } | { kind: 'pack'; pack: number } | { kind: 'king'; kingId: string }
export type MiltyPick = MiltyPickInput & { playerId: string; madeBy: 'player' | 'organiser' | 'site' }

export interface Milty {
  slices: string[][]
  fixed: Record<string, string>
  pool: string[]
  order: string[]
  picks: MiltyPick[]
}

export interface Ban {
  id: string
  factionId: string | null
  byOrganiser: boolean
}

export interface Ranking {
  factionIds: string[]
  byOrganiser: boolean
}

export interface Pick {
  factionId: string
  byOrganiser: boolean
}

export interface Result {
  factionId: string | null
  colourId: string | null
  kingId: string | null
  homeId: string | null
  rankReceived: number | null
  drawPosition: number | null
  priorityPosition: number | null
  byOrganiser: boolean
}

export interface Player {
  id: string
  name: string
  seat: number
  linkVersion: number
  joinedAfterBans: boolean
  ban: Ban | null
  ranking: Ranking | null
  colourIds: string[]
  dealt: string[]
  pick: Pick | null
  result: Result | null
}

export interface Placement {
  key: string
  tile: string
  playerId: string
  automatic: boolean
  byOrganiser: boolean
  placedByName: string | null
}

export interface Build {
  hands: string[][]
  extras: string[]
  placements: Placement[]
  closed: boolean
}

export interface LayoutChoice {
  slug: string | null
  link: string | null
  openedFrom?: string | null | undefined
}

export interface Settings {
  expansionIds: string[]
  method: Method
  setSize: number | null
  setsVisible: boolean | null
  seatMode: SeatMode
  colourMode: ColourMode
  speakerMode: SpeakerMode
  systemMode: SystemMode
  mapVisibility: MapVisibility
  handMode: HandMode
  setup: Setup
  milty: MiltySettings | null
  mode: Mode
  twilight: TwilightSettings | null
}

export interface Game extends Settings {
  id: string
  victoryPoints: number
  organiserId: string
  title: string
  plannedDate: string | null
  note: string
  speakerPlayerId: string | null
  stage: Stage
  version: number
  createdAt: string
  removedPlayersBans: { id: string; factionId: string; byOrganiser: boolean }[]
  players: Player[]
  layoutSlug: string | null
  map: Saved | null
  mapRevealed: boolean
  build: Build | null
  records: PlayRecord[]
  playCounter: number
  draftState: Milty | null
  twilightState: Twilight | null
}

export interface Catalogue {
  expansions: { id: string; name: string; requiresId: string | null }[]
  factions: { id: string; name: string; expansionId: string; colourIds: string[] }[]
  colours: { id: string; name: string }[]
}

export interface Chance {
  int(below: number): number
  id(): string
}

export type ErrorCode = 'invalid' | 'conflict' | 'not_found' | 'forbidden'

export class GameError extends Error {
  override name = 'GameError'
  readonly code: ErrorCode
  readonly field: string | undefined
  constructor(code: ErrorCode, message: string, field?: string) {
    super(message)
    this.code = code
    this.field = field
  }
}

export function shuffle<T>(items: readonly T[], chance: Chance): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = chance.int(i + 1)
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}
