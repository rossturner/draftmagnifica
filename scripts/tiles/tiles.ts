import { tiles as facts, type Expansion, type Tile as Fact } from '../../worker/map/tiles.ts'
import { surfaces, unpictured } from './surfaces.ts'

export type Planet = Fact['planets'][number] & { cols?: string[]; pc?: string[]; gi?: string }
export type Tile = Omit<Fact, 'planets'> & { set: string; icon: string | null; orig: boolean; planets: Planet[] }

const names: Record<Expansion, string> = { base: 'Base game', pok: 'Prophecy of Kings', te: "Thunder's Edge", ds: 'Discordant Stars', us: 'Uncharted Space' }

export const sets = Object.values(names)

export const tiles: Tile[] = facts.map((t) => {
  const painted = surfaces[t.id] ?? []
  let n = 0
  const planets = t.planets.map((p) => (p.station ? p : { ...p, ...painted[n++] }))
  return { ...t, set: names[t.expansion], icon: t.faction, orig: !unpictured.includes(t.id), planets }
})
