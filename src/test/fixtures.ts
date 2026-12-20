import type { Catalogue } from '../../worker/draft/model.ts'
import { boardBySlug } from '../../worker/map/boards.ts'
import { startingLink } from '../../worker/map/link.ts'
import type { GameView } from '../../worker/draft/view.ts'

const faction = (id: string, name: string, expansionId: string, colourIds: string[] = []) => ({ id, name, expansionId, colourIds })

export const catalogue: Catalogue = {
  expansions: [
    { id: 'base', name: 'Base game', requiresId: null },
    { id: 'pok', name: 'Prophecy of Kings', requiresId: 'base' },
    { id: 'te', name: 'Thunder’s Edge', requiresId: 'base' },
    { id: 'ds', name: 'Discordant Stars', requiresId: 'pok' },
    { id: 'us', name: 'Uncharted Space', requiresId: 'base' },
  ],
  factions: [
    faction('arborec', 'The Arborec', 'base', ['green']),
    faction('barony-of-letnev', 'The Barony of Letnev', 'base', ['red', 'black']),
    faction('emirates-of-hacan', 'The Emirates of Hacan', 'base', ['yellow', 'orange']),
    faction('federation-of-sol', 'The Federation of Sol', 'base', ['blue', 'yellow']),
    faction('naalu-collective', 'The Naalu Collective', 'base', ['green', 'yellow']),
    faction('nekro-virus', 'The Nekro Virus', 'base', ['red']),
    faction('universities-of-jol-nar', 'The Universities of Jol-Nar', 'base', ['blue', 'purple']),
    faction('winnu', 'The Winnu', 'base', ['orange', 'purple', 'yellow']),
    faction('xxcha-kingdom', 'The Xxcha Kingdom', 'base', ['green', 'blue']),
    faction('yssaril-tribes', 'The Yssaril Tribes', 'base', ['green', 'yellow']),
    faction('argent-flight', 'The Argent Flight', 'pok', ['orange']),
    faction('empyrean', 'The Empyrean', 'pok', ['purple']),
    faction('nomad', 'The Nomad', 'pok', ['blue', 'purple']),
    faction('titans-of-ul', 'The Titans of Ul', 'pok', ['pink']),
    faction('last-bastion', 'Last Bastion', 'te', ['blue']),
    faction('tnelis-syndicate', 'Tnelis Syndicate', 'ds'),
  ],
  colours: ['red', 'blue', 'yellow', 'purple', 'green', 'black', 'orange', 'pink', 'grey'].map((id) => ({
    id,
    name: id[0]!.toUpperCase() + id.slice(1),
  })),
}

type View = GameView
type ViewPlayer = View['players'][number]

export const player = (id: string, name: string, changes: Partial<ViewPlayer> = {}): ViewPlayer => ({
  id,
  name,
  seat: null,
  submitted: false,
  submittedByOrganiser: false,
  joinedAfterBans: false,
  ban: null,
  ranking: null,
  set: null,
  result: null,
  colourRanking: null,
  ...changes,
})

export const names = ['Hannah', 'Marcus', 'Priya', 'Rachel', 'Thomas', 'Georgia']

export const view = (changes: Partial<View> = {}): View => ({
  id: 'g1',
  title: 'Solstice Showdown',
  plannedDate: '2027-01-16',
  note: '',
  expansionIds: ['pok'],
  method: 'ban_rank',
  setSize: null,
  setsVisible: null,
  seatMode: 'random',
  colourMode: 'faction',
  speakerMode: 'draft',
  systemMode: 'table',
  mapVisibility: 'start',
  handMode: 'kept',
  map: { link: startingLink(boardBySlug.get('6-standard')!), layoutSlug: null, own: false, hidden: false, fits: true },
  build: null,
  waitingFor: null,
  speakerPlayerId: null,
  stage: 'setting_up',
  minimumRanking: 4,
  factionIds: [],
  colourIds: ['red', 'blue', 'yellow', 'purple', 'green', 'black', 'orange', 'pink'],
  turnPlayerId: null,
  removedPlayersBans: [],
  isOrganiser: false,
  players: names.map((name, i) => player(`p${i + 1}`, name)),
  me: null,
  ...changes,
})

export const organiser = { 'GET /api/auth/me': { organiser: { displayName: 'Rachel', email: 'rachel@example.com' } } }
