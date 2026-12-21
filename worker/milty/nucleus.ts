import { type Chance, shuffle } from '../draft/model.ts'
import { ringOf } from '../map/spaces.ts'
import { type Expansion, tileById } from '../map/tiles.ts'
import { blocked, CHEAP, drawSlice, freshPools, impossible, mostFailed, newWork, REPAIRS, slotsFor, tally, weighted, type Work } from './make.ts'
import { boardFails, has, legendary, near, onBoard, type SliceRules, sliceFails } from './rules.ts'
import type { Board } from './shared.ts'
import { slotsOf } from './slots.ts'
import { fixedSpaces, NUCLEUS_WEDGE_MAX, NUCLEUS_WEDGE_MIN, NUCLEUS_WEDGE_SPREAD, redsWanted, tierChoices } from './styles.ts'
import { leftover, type Tier, tierOf } from './tiers.ts'
import { sliceValue, wedgeValue } from './value.ts'

type Kind = 'alpha' | 'beta' | 'legendary'
type Counts = Record<Kind, number>

const worms = (alpha: number, beta: number) => ({ weight: 1, value: { alpha, beta } })
const MAP_WORMHOLES = [worms(3, 3), worms(3, 2), worms(2, 3), worms(3, 1), worms(1, 3), worms(2, 2), worms(3, 0), worms(0, 3), worms(2, 1), worms(1, 2), worms(2, 0), worms(0, 2), worms(1, 1), worms(0, 1), worms(1, 0), worms(0, 0)]
const MAP_LEGENDARIES = [{ weight: 1, value: 0 }, { weight: 1, value: 1 }, { weight: 1, value: 2 }]
const ALL_WORMHOLES = [worms(3, 2), worms(2, 3), worms(3, 3)]
const ALL_LEGENDARIES = [{ weight: 1, value: 1 }, { weight: 2, value: 2 }]
const TARGETS: Record<Tier, number> = { high: 7, med: 8, low: 7, red: 15 }
const MOST_LEGENDARY = 4
const SPREAD_ENOUGH = 3
const SWAPS = 10
const APART = 3
const TRY = 10
const TIERS = ['high', 'med', 'low', 'red'] as const
const KINDS = ['alpha', 'beta', 'legendary'] as const

const tile = (id: string) => tileById.get(id)!
const anomaly = (id: string) => tile(id).anom.length > 0
const red = (id: string) => tile(id).type === 'red'
const test: Record<Kind, (id: string) => boolean> = { alpha: has('alpha'), beta: has('beta'), legendary }
const planets = (slice: readonly string[]) => slice.reduce((n, id) => n + tile(id).planets.length, 0)
const planetsFit = (slice: readonly string[]) => planets(slice) >= 2 && planets(slice) <= 5
const held = (tiles: readonly string[]): Counts => ({ alpha: tiles.filter(test.alpha).length, beta: tiles.filter(test.beta).length, legendary: tiles.filter(legendary).length })
const apart = (a: string, b: string) => {
  const [aq, ar] = a.split(',').map(Number) as [number, number]
  const [bq, br] = b.split(',').map(Number) as [number, number]
  return ringOf({ q: aq - bq, r: ar - br })
}

function drawTotals(chance: Chance): { all: Counts; map: Counts } {
  const all = weighted(ALL_WORMHOLES, chance).value
  const allLegendary = weighted(ALL_LEGENDARIES, chance).value
  const map = weighted(MAP_WORMHOLES, chance).value
  const mapLegendary = weighted(MAP_LEGENDARIES, chance).value
  return { all: { ...all, legendary: allLegendary }, map: { ...map, legendary: mapLegendary } }
}

const WEDGES: readonly (readonly [string, string, string])[] = slotsOf(6).map((seat) => {
  const ring = seat[4]!
  const [left, right] = fixedSpaces('nucleus', 6).filter((key) => near(key, ring) && apart(key, '0,0') > 1)
  return [ring, left!, right!] as const
})

const wedgesOf = (players: number) => (players === 6 ? WEDGES : [])

function chooseFeatures(share: Counts, spare: readonly string[], chance: Chance): string[][] {
  const chosen: string[][] = []
  for (const kind of KINDS) chosen.push(shuffle(spare.filter((id) => test[kind](id) && !chosen.flat().includes(id)), chance).slice(0, share[kind]))
  return chosen
}

function placeFeatures(players: number, features: readonly string[][], chance: Chance): Record<string, string> {
  const fixed: Record<string, string> = {}
  const free = shuffle(fixedSpaces('nucleus', players), chance)
  for (const tiles of features) {
    const chosen: string[] = []
    for (const id of tiles) {
      const ranked = free.map((key) => ({ key, nearest: Math.min(...chosen.map((other) => apart(key, other))) }))
      const sorted = chosen.length ? ranked.sort((a, b) => a.nearest - b.nearest) : [ranked[ranked.length - 1]!]
      const { key } = sorted.find((k) => k.nearest >= APART) ?? sorted[sorted.length - 1]!
      free.splice(free.indexOf(key), 1)
      chosen.push(key)
      fixed[key] = id
    }
  }
  return fixed
}

const FIXED_KEYS = [...new Set([6, 8].flatMap((players) => fixedSpaces('nucleus', players)))]
const NEXT_TO = new Map(FIXED_KEYS.map((key) => [key, FIXED_KEYS.filter((other) => near(key, other))]))
const fits = (key: string, id: string, fixed: Record<string, string>) => !anomaly(id) || !NEXT_TO.get(key)!.some((other) => fixed[other] && anomaly(fixed[other]))

type Filling = { pools: Record<Tier, string[]>; fixed: Record<string, string>; reds: number; empty: number }

function place(f: Filling, key: string, wanted: Tier, good: (id: string) => boolean = () => true): void {
  const forced = f.reds >= f.empty && f.pools.red.length > 0
  const tier = forced ? 'red' : wanted
  const order = [tier, ...TIERS.filter((t) => t !== tier)]
  const tests = [(id: string) => fits(key, id, f.fixed) && good(id), (id: string) => fits(key, id, f.fixed), () => true]
  const tries = tests.flatMap((ok) => order.map((t) => [t, ok] as const))
  for (const [t, ok] of tries) {
    const at = f.pools[t].findIndex(ok)
    if (at < 0) continue
    const id = f.pools[t].splice(at, 1)[0]!
    f.fixed[key] = id
    f.empty--
    if (red(id)) f.reds--
    return
  }
}

const inRange = (value: number) => value >= NUCLEUS_WEDGE_MIN && value <= NUCLEUS_WEDGE_MAX

function fillWedges(players: number, f: Filling, chance: Chance): void {
  const wedges = wedgesOf(players)
  const plan = new Map<string, Tier>()
  for (const wedge of wedges) {
    const tiers = shuffle(weighted(tierChoices.nucleus, chance).tiers, chance)
    wedge.forEach((key, j) => { if (!f.fixed[key] && !plan.has(key)) plan.set(key, tiers[j]!) })
  }
  const redAt = (key: string) => (f.fixed[key] ? red(f.fixed[key]) : plan.get(key) === 'red')
  const load = (key: string) => wedges.filter((w) => w.includes(key)).reduce((n, w) => n + w.reduce((m, k, j) => m + (redAt(k) ? (j === 0 ? 1 : 0.5) : 0), 0), 0)
  for (let short = f.reds - [...plan.values()].filter((t) => t === 'red').length; short > 0; short--) {
    const options = shuffle([...plan].filter(([, t]) => t !== 'red').map(([key]) => key), chance)
    if (!options.length) break
    plan.set(options.reduce((a, b) => (load(b) < load(a) ? b : a)), 'red')
  }
  for (const wedge of wedges) {
    const empty = [0, 1, 2].filter((j) => !f.fixed[wedge[j]!])
    const last = empty.pop()
    for (const j of empty) place(f, wedge[j]!, plan.get(wedge[j]!)!)
    if (last === undefined) continue
    const value = (id: string) => {
      const [ring, left, right] = wedge.map((key, j) => (j === last ? id : f.fixed[key]))
      return !ring || !left || !right || inRange(wedgeValue(ring, left, right))
    }
    place(f, wedge[last]!, plan.get(wedge[last]!)!, value)
  }
}

function fillToTargets(players: number, slices: readonly string[][], f: Filling, chance: Chance): void {
  const left = { ...TARGETS }
  for (const id of [...slices.flat(), ...Object.values(f.fixed)]) left[tierOf.get(id)!] = Math.max(0, left[tierOf.get(id)!] - 1)
  for (const key of shuffle(fixedSpaces('nucleus', players).filter((k) => !f.fixed[k]), chance)) {
    const weights = TIERS.some((t) => left[t] > 0) ? left : TARGETS
    const open = TIERS.filter((t) => f.pools[t].length).map((t) => ({ tier: t, weight: weights[t] })).filter((c) => c.weight > 0)
    const tier = open.length ? weighted(open, chance).tier : 'red'
    place(f, key, tier)
    left[tier] = Math.max(0, left[tier] - 1)
  }
}

const traitsOf = (id: string) => tile(id).planets.flatMap((p) => p.trait)
const spreadOf = (count: Record<string, number>) => Math.max(...Object.values(count)) - Math.min(...Object.values(count))
const plain = (id: string) => !tile(id).worm.length && !legendary(id)

function evenTraits(players: number, slices: string[][], fixed: Record<string, string>, pools: Record<Tier, string[]>, rules: SliceRules, inSlices: boolean, work: Work): void {
  const count: Record<string, number> = { cultural: 0, hazardous: 0, industrial: 0 }
  for (const id of [...slices.flat(), ...Object.values(fixed)]) for (const trait of traitsOf(id)) count[trait] = (count[trait] ?? 0) + 1
  for (let swap = 0; swap < SWAPS && work.left > 0; swap++) {
    work.left -= CHEAP
    const spread = spreadOf(count)
    if (spread < SPREAD_ENOUGH) return
    const most = Object.keys(count).reduce((a, b) => (count[b]! > count[a]! ? b : a))
    const least = Object.keys(count).reduce((a, b) => (count[b]! < count[a]! ? b : a))
    const after = (out: string, into: string) => {
      const next = { ...count }
      for (const trait of traitsOf(out)) next[trait]! -= 1
      for (const trait of traitsOf(into)) next[trait]! += 1
      return next
    }
    const places = [...Object.keys(fixed).map((key) => ({ key, slice: -1, at: -1, id: fixed[key]! })), ...(inSlices ? slices.flatMap((s, slice) => s.map((id, at) => ({ key: '', slice, at, id }))) : [])]
    const options = places.filter((p) => plain(p.id) && traitsOf(p.id).includes(most)).flatMap((p) => pools[tierOf.get(p.id)!].filter((id) => plain(id) && traitsOf(id).includes(least)).map((into) => ({ ...p, into, spread: spreadOf(after(p.id, into)) }))).filter((o) => o.spread < spread).sort((a, b) => a.spread - b.spread)
    const chosen = options.find((o) => {
      if (o.slice < 0) return fits(o.key, o.into, Object.fromEntries(Object.entries(fixed).filter(([k]) => k !== o.key))) && !wedgesFail(players, { ...fixed, [o.key]: o.into })
      const changed = slices[o.slice]!.map((id, i) => (i === o.at ? o.into : id))
      return planetsFit(changed) && sliceFails(changed, rules, 'nucleus').length === 0
    })
    if (!chosen) return
    Object.assign(count, after(chosen.id, chosen.into))
    const pool = pools[tierOf.get(chosen.id)!]
    pool.splice(pool.indexOf(chosen.into), 1, chosen.id)
    if (chosen.slice < 0) fixed[chosen.key] = chosen.into
    else slices[chosen.slice] = slices[chosen.slice]!.map((id, i) => (i === chosen.at ? chosen.into : id))
  }
}

function wedgesFail(players: number, fixed: Record<string, string>): boolean {
  const values = wedgesOf(players).map(([ring, left, right]) => wedgeValue(fixed[ring]!, fixed[left]!, fixed[right]!))
  return values.some((v) => !inRange(v)) || (values.length > 0 && Math.max(...values) - Math.min(...values) > NUCLEUS_WEDGE_SPREAD)
}

function mapFails(players: number, top: readonly string[][], fixed: Record<string, string>): string[] {
  if (Object.keys(fixed).length < fixedSpaces('nucleus', players).length) return ['count']
  const fails = boardFails(players, top, fixed, MOST_LEGENDARY)
  if (wedgesFail(players, fixed)) fails.push('wedges')
  return fails
}

export function nucleusFails(players: number, board: Board, rules: SliceRules): string[] {
  const fails: string[] = []
  if (board.slices.some((s) => sliceValue(s, 'nucleus') < rules.minValue || sliceValue(s, 'nucleus') > rules.maxValue)) fails.push('value')
  if (!board.slices.every(planetsFit)) fails.push('planets')
  return [...fails, ...mapFails(players, onBoard(players, board.slices, 'nucleus'), board.fixed)]
}

function finish(players: number, slicesIn: readonly string[][], placed: Record<string, string>, expansions: readonly Expansion[], rules: SliceRules, chance: Chance, work: Work, inSlices: boolean): Board | null {
  work.left -= TRY
  work.full++
  const slices = slicesIn.map((s) => [...s])
  const fixed = { ...placed }
  const pools = freshPools(expansions, new Set([...slices.flat(), ...Object.values(fixed)]), chance, work)
  const top = onBoard(players, slices, 'nucleus')
  const f: Filling = { pools, fixed, reds: redsWanted(players) - [...top.flat(), ...Object.values(fixed)].filter(red).length, empty: fixedSpaces('nucleus', players).length - Object.keys(fixed).length }
  fillWedges(players, f, chance)
  fillToTargets(players, slices, f, chance)
  const before = mapFails(players, top, fixed)
  if (before.length) {
    tally(work.set, before)
    return null
  }
  evenTraits(players, slices, fixed, pools, rules, inSlices, work)
  const fails = mapFails(players, inSlices ? onBoard(players, slices, 'nucleus') : top, fixed)
  if (fails.length === 0) return { slices, fixed }
  tally(work.set, fails)
  return null
}

function sharedOnly(players: number, slices: readonly string[][], expansions: readonly Expansion[], rules: SliceRules, chance: Chance, work: Work): Board | null {
  const { all } = drawTotals(chance)
  const holding = held(slices.flat())
  const share = Object.fromEntries(KINDS.map((k) => [k, Math.max(0, all[k] - holding[k])])) as Counts
  const placed = placeFeatures(players, chooseFeatures(share, leftover(expansions, slices.flat()), chance), chance)
  return finish(players, slices, placed, expansions, rules, chance, work, false)
}

export function nucleusShared(players: number, slices: readonly string[][], expansions: readonly Expansion[], rules: SliceRules, chance: Chance): Board {
  const work = newWork()
  while (work.left > 0) {
    const board = sharedOnly(players, slices, expansions, rules, chance, work)
    if (board) return board
  }
  throw blocked(mostFailed(work, 'count'), true)
}

function drawSlices(count: number, keep: readonly string[][], owed: Counts, placed: Record<string, string>, expansions: readonly Expansion[], rules: SliceRules, chance: Chance, work: Work): string[][] | null {
  const slots = slotsFor(count, keep)
  const pools = freshPools(expansions, new Set([...Object.values(placed), ...keep.flat()]), chance, work)
  const fresh = slots.flatMap((s, i) => (s ? [] : [i]))
  const owedTiles = shuffle(KINDS.flatMap((kind) => shuffle(Object.values(pools).flat().filter(test[kind]), chance).slice(0, owed[kind])), chance)
  const musts = fresh.map((_, n) => [...new Set(owedTiles.filter((_, m) => m % fresh.length === n))])
  const made = [...slots]
  for (const [n, i] of fresh.entries()) {
    const present = musts[n]!.filter((id) => pools[tierOf.get(id)!].includes(id))
    const slice = drawSlice(pools, rules, chance, work, 'nucleus', (s) => planetsFit(s) && present.every((id) => s.includes(id)), present)
    if (!slice) return null
    made[i] = slice
  }
  return made as string[][]
}

export function nucleusBoard(players: number, count: number, expansions: readonly Expansion[], rules: SliceRules, chance: Chance, keep: readonly string[][]): Board {
  const work = newWork()
  if (keep.length >= count) return nucleusShared(players, keep.slice(0, count), expansions, rules, chance)
  while (work.left > 0) {
    const { all, map } = drawTotals(chance)
    const holding = held(keep.flat())
    const mapShare = Object.fromEntries(KINDS.map((k) => [k, keep.length ? Math.max(0, all[k] - holding[k]) : map[k]])) as Counts
    const features = chooseFeatures(mapShare, leftover(expansions, keep.flat()), chance)
    const placed = placeFeatures(players, features, chance)
    const onMap = held(Object.values(placed))
    const owed = Object.fromEntries(KINDS.map((k) => [k, Math.max(0, all[k] - onMap[k] - holding[k])])) as Counts
    const slices = drawSlices(count, keep, owed, placed, expansions, rules, chance, work)
    if (!slices) {
      work.short++
      continue
    }
    for (let repair = 0; repair < REPAIRS && work.left > 0; repair++) {
      const board = finish(players, slices, repair ? placeFeatures(players, features, chance) : placed, expansions, rules, chance, work, true)
      if (board) return board
    }
  }
  throw impossible(work, keep.length > 0)
}
