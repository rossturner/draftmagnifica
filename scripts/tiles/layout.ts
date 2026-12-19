import type { Planet, Tile } from './tiles.ts'

export const HEX = '50,0 150,0 200,86.6 150,173.2 50,173.2 0,86.6', CY = 86.6
export type Placed = Required<Planet> & { crowd: boolean; bx: number; by: number; box: number[] }
export type Worm = [kind: string, x: number, y: number, r: number]
export type Plan = { seed: number; all: Placed[]; planets: Placed[]; stations: Placed[]; worms: Worm[]; rift: number[] | null; occ: number[][] }

const SPOTS = [[134, 118], [66, 56], [134, 56], [66, 118], [100, 86.6]]
function spot(occ: number[][], r: number) {
  if (!occ.length) return [100, CY]
  let best = SPOTS[0], score = -1e9
  for (const s of SPOTS) { const m = Math.min(...occ.map((o) => Math.hypot(o[0] - s[0], o[1] - s[1]) - o[2])) - r; if (m > score + 0.01) { score = m; best = s } }
  return best
}
export function layout(t: Tile): Plan {
  const seed = (t.id === '112' ? 18 : parseInt(t.id) || 83) * 7 + (t.id.endsWith('B') ? 3 : 0), occ: number[][] = [], crowd = t.planets.length > 2
  const all = t.planets.map((p): Placed => ({ x: 0, y: 0, r: 0, cols: [], pc: [], gi: '', ...p, crowd, bx: 0, by: 0, box: [] }))
  const planets = all.filter((p) => !p.station), stations = all.filter((p) => p.station)
  planets.forEach((p) => { p.r = +(p.r * (p.name === 'Mecatol Rex' ? 1.04 : planets.length > 2 ? 0.76 : 0.88)).toFixed(1); occ.push([p.x, p.y, p.r]) })
  stations.forEach((p) => { const s = t.at.station || spot(occ, 24); p.x = s[0]; p.y = s[1]; p.r = 22; occ.push([s[0], s[1], 30]) })
  if (t.icon) occ.push([56, 151, 15])
  const lone = !t.planets.length && t.worm.length === 1 && !t.anom.includes('gravity_rift') && !t.anom.includes('supernova')
  const worms = t.worm.map((k): Worm => { const s = lone && t.faction ? [100, CY] : t.at[k] || spot(occ, 24); occ.push([s[0], s[1], lone ? 44 : 28]); return [k, s[0], s[1], lone ? 36 : t.worm.length > 2 ? 18 : 24] })
  let rift: number[] | null = null
  if (t.anom.includes('gravity_rift')) { rift = t.at.rift ? [t.at.rift[0], t.at.rift[1], t.at.rift[2] * 1.3] : [...spot(occ, 26), 23]; occ.push([rift[0], rift[1], rift[2] * 1.3]) }
  return { seed, all, planets, stations, worms, rift, occ }
}
