import type { GameView } from '../../worker/draft/view.ts'
import type { Point } from '../../worker/play/view.ts'
import { gameMap } from '../game/gameMap.ts'
import type { Game } from '../game/model.ts'
import type { Screen } from '../screen/screen.ts'

const seated: [name: string, factionId: string, colourId: string, card: string][] = [
  ['Hannah', 'naalu-collective', 'green', 'leadership'],
  ['Marcus', 'federation-of-sol', 'blue', 'diplomacy'],
  ['Priya', 'xxcha-kingdom', 'orange', 'politics'],
  ['Rachel', 'emirates-of-hacan', 'yellow', 'construction'],
  ['Thomas', 'titans-of-ul', 'pink', 'trade'],
  ['Georgia', 'nomad', 'purple', 'warfare'],
]
const ids = ['hannah', 'marcus', 'priya', 'rachel', 'thomas', 'georgia'] as const
type Id = (typeof ids)[number]

const objective = (id: string, worth: number, scoredBy: Id[]) => ({ id, worth, scoredBy, secret: false })
const objectives = [
  objective('corner-the-market', 1, ['hannah', 'priya', 'rachel', 'georgia']),
  objective('erect-a-monument', 1, ['marcus', 'priya', 'rachel']),
  objective('intimidate-council', 1, ['hannah', 'marcus', 'rachel', 'thomas']),
  objective('negotiate-trade-routes', 1, ['priya', 'georgia']),
  objective('develop-weaponry', 1, ['thomas']),
  objective('form-galactic-brain-trust', 2, ['rachel']),
]
const secrets: Record<string, number> = { hannah: 1, marcus: 1, priya: 2, thomas: 1, georgia: 1 }
const point = (position: number, playerId: Id, source: string, from: Id | null = null): Point => ({ position, round: 4, playerId, points: 1, source, card: null, from, description: null })
const points = [point(20, 'rachel', 'custodians'), point(21, 'rachel', 'imperial'), point(22, 'hannah', 'support', 'georgia'), point(23, 'marcus', 'support', 'thomas')]
const sum = (worths: number[]) => worths.reduce((total, n) => total + n, 0)

const play: NonNullable<GameView['play']> = {
  counter: 30,
  round: 5,
  phase: 'action',
  speaker: 'priya',
  victoryPoints: 10,
  cards: [...seated.map(([, , , id], i) => ({ id, number: i + 1, holder: ids[i]!, chooser: ids[i]!, goods: 0 })), { id: 'technology', number: 7, holder: null, chooser: null, goods: 1 }, { id: 'imperial', number: 8, holder: null, chooser: null, goods: 1 }],
  chooser: null,
  receiverNeeded: false,
  acting: 'rachel',
  passed: ['marcus'],
  zero: null,
  naalu: true,
  turnOrder: seated.map(([, , , card], i) => ({ playerId: ids[i]!, number: i === 0 ? 0 : i + 1, cards: [card] })),
  votingOrder: ['rachel', 'thomas', 'georgia', 'hannah', 'marcus', 'priya'],
  objectives,
  secrets,
  laws: [{ id: 'fleet-regulations', holder: null, position: 24 }, { id: 'minister-of-commerce', holder: 'thomas', position: 25 }],
  tyrant: null,
  edicts: [],
  held: {},
  points,
  totals: Object.fromEntries(ids.map((id) => [id, sum(objectives.filter((o) => o.scoredBy.includes(id)).map((o) => o.worth)) + (secrets[id] ?? 0) + points.filter((p) => p.playerId === id).length])),
  custodiansTaken: true,
  backTo: null,
  winner: null,
  history: [],
}

const withMap = (spaces: string): Game => ({
  id: 'example',
  version: 0,
  play,
  title: 'TI4 at Rachel’s',
  plannedDate: null,
  note: '',
  expansionIds: ['pok'],
  method: 'ban_rank',
  setSize: null,
  setsVisible: null,
  seatMode: 'random',
  colourMode: 'faction',
  speakerMode: 'draft',
  systemMode: 'players',
  mapVisibility: 'start',
  handMode: 'kept',
  setup: 'standard',
  mode: 'standard',
  twilight: null,
  milty: null,
  victoryPoints: 10,
  map: { link: `?spaces=${spaces}&sets=pok`, layoutSlug: null, own: false, hidden: false, fits: true },
  build: null,
  waitingFor: null,
  speakerPlayerId: 'priya',
  stage: 'ready',
  minimumRanking: 4,
  factionIds: [],
  colourIds: [],
  turnPlayerId: null,
  removedPlayersBans: [],
  isOrganiser: false,
  me: null,
  players: seated.map(([name, factionId, colourId], i) => ({
    id: ids[i]!,
    name,
    seat: i + 1,
    submitted: false,
    submittedByOrganiser: false,
    joinedAfterBans: false,
    ban: null,
    ranking: null,
    set: null,
    colourRanking: null,
    result: { factionId, colourId, kingId: null, homeId: null, rankReceived: 1, drawPosition: i + 1, priorityPosition: i + 1, byOrganiser: false },
  })),
})

export const game = withMap('114,99,103,110,40,102,28,38,27,49,43,97,67,50,72,47,42,75,H0,25,101,H1,80,74,H2,108,39,H3,109,41,H4,107,111,H5,105,117')
export const finished = gameMap(game)!
export const building = gameMap(withMap('32,75,27,59,34,37,28,41,31,79,35,_,19,_,30,40,65,42,H0,_,_,H1,_,_,H2,_,_,H3,_,_,H4,_,_,H5,_,_'))!
export const open = ['1,1', '-1,2']
export const hand = ['23', '44', '77']

const { history: _, ...shown } = play
export const screen: Screen = { version: 0, mode: 'standard', started: true, players: seated.map(([name, factionId, colourId], i) => ({ id: ids[i]!, name, seat: i + 1, factionId, kingId: null, colourId })), play: shown }

export const ranked = ['emirates-of-hacan', 'federation-of-sol', 'naalu-collective', 'winnu']
export const assigned = 'federation-of-sol'
export const offered = ['argent-flight', 'yssaril-tribes', 'nekro-virus']
export const chosen = 'yssaril-tribes'

export const slices: { tiles: string[]; chosenBy: string | null }[] = [
  { tiles: ['49', '35', '65', '20', '40'], chosenBy: 'Hannah' },
  { tiles: ['33', '68', '48', '74', '63'], chosenBy: 'Thomas' },
  { tiles: ['36', '37', '44', '60', '79'], chosenBy: null },
  { tiles: ['67', '24', '45', '28', '26'], chosenBy: null },
]

export const layouts = ['4-hyperlanes', '5-hyperlanes', '6-standard', '7-hyperlanes', '8-hyperlanes', '9-six-each']
