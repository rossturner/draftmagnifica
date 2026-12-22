export type Phase = 'strategy' | 'action' | 'status' | 'agenda' | 'benediction'
export interface RecordPlayer { playerId: string; role: 'player' | 'other'; points: number }
export interface PlayRecord {
  position: number
  kind: string
  card: string | null
  fromCard: string | null
  description: string | null
  refersTo: number | null
  requestId: string
  recordedBy: string | null
  recordedByName: string | null
  recordedAt: string
  players: RecordPlayer[]
}
export interface Holding { card: string; holder: string; chooser: string }
export interface RevealedObjective { id: string; worth: number; scoredBy: string[]; secret: boolean }
export interface Point { position: number; round: number; playerId: string; points: number; source: string; card: string | null; from: string | null; description: string | null }
export interface LawInPlay { id: string; holder: string | null; position: number }
export interface EdictResolved { id: string; round: number; position: number; playerId: string | null; at: number; extra: boolean }
export interface Snapshot { phase: Phase; round: number; holdings: Holding[]; goods: Record<string, number>; taken: Record<string, number>; passed: string[]; acting: string | null; zero: string | null }
export interface PlayState {
  round: number
  phase: Phase
  speaker: string | null
  holdings: Holding[]
  goods: Record<string, number>
  taken: Record<string, number>
  acting: string | null
  passed: string[]
  zero: string | null
  objectives: RevealedObjective[]
  secrets: Record<string, number>
  laws: LawInPlay[]
  tyrant: string | null
  edicts: EdictResolved[]
  held: Record<string, string[]>
  points: Point[]
  winner: string | null
  ended: Snapshot[]
}
export interface TurnEntry { playerId: string; number: number; cards: string[] }
