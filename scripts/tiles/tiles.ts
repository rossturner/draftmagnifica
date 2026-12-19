import { tiles as facts, type Expansion } from '../../worker/map/tiles.ts'
import { surfaces, unpictured } from './surfaces.ts'

export type Planet = { name: string; res: number; inf: number; trait: string[]; tech: string[]; leg: boolean; station: boolean; x?: number; y?: number; r?: number; cols?: string[]; pc?: string[]; gi?: string }
export type Tile = { id: string; set: string; type: string; faction: string | null; icon: string | null; orig: boolean; worm: string[]; anom: string[]; lanes: number[][] | null; at: Record<string, number[]>; planets: Planet[] }

const names: Record<Expansion, string> = { base: 'Base game', pok: 'Prophecy of Kings', te: "Thunder's Edge", ds: 'Discordant Stars', us: 'Uncharted Space' }

export const sets = Object.values(names)

export const tiles: Tile[] = facts.map((t) => {
  const painted = surfaces[t.id] ?? []
  let n = 0
  const planets = t.planets.map((p) => (p.station ? p : { ...p, ...painted[n++] }))
  return { ...t, set: names[t.expansion], icon: t.faction, orig: !unpictured.includes(t.id), planets }
})
