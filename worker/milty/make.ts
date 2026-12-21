import { type Chance, GameError, shuffle } from '../draft/model.ts'
import type { Expansion } from '../map/tiles.ts'
import { frontPlanet, has, highNext, legendary, placementFails, safePath, setFails, sliceFails, type SliceRules } from './rules.ts'
import { maxSlices, type Tier, tieredTiles, tierOf } from './tiers.ts'

const ATTEMPTS = 60
const REPAIRS = 12
const REPAIR_ATTEMPTS = 8
const SLICE_TRIES = 40
const BUDGET = 300
const CHEAP = 0.05

const reasons: Record<string, string> = {
  value: 'the slice value range',
  resources: 'the optimal resources',
  influence: 'the optimal influence',
  open: 'the open systems next to home',
  anomalies: 'keeping anomalies apart',
  features: 'one wormhole of each kind and one legendary planet per slice',
  count: 'the number of slices',
  alpha: 'the alpha wormholes',
  beta: 'the beta wormholes',
  legendary: 'the legendary planets',
  safePath: 'no anomaly on the way to Mecatol Rex',
  frontPlanet: 'a planet system in front of home',
  highNext: 'a high-tier system next to home',
}

interface Work {
  left: number
  slice: Map<string, number>
  set: Map<string, number>
  last: string[][] | null
  full: number
  short: number
  draws: number
}

const newWork = (): Work => ({ left: BUDGET, slice: new Map(), set: new Map(), last: null, full: 0, short: 0, draws: 0 })
const tally = (counts: Map<string, number>, fails: readonly string[]) => fails.forEach((fail) => counts.set(fail, (counts.get(fail) ?? 0) + 1))
const known = (slots: readonly (string[] | null)[]) => slots.filter((s): s is string[] => s !== null)

const blocked = (rule: string, kept = false) =>
  new GameError('invalid', `No set of slices meets the slice rules ${kept ? 'and keeps the current slices' : 'with these expansions'}. Loosen the rule for ${reasons[rule] ?? rule}.`, 'rules')

const MOSTLY = 0.8

const impossible = (work: Work, kept: boolean) => {
  const worstOf = (counts: Map<string, number>) => [...counts].sort((a, b) => b[1] - a[1])[0]
  const slice = worstOf(work.slice)
  const sliceBlocks = !!slice && slice[1] >= MOSTLY * work.draws
  const [worst] = (work.set.size && work.full > work.short && !sliceBlocks ? worstOf(work.set) : slice) ?? ['value']
  return blocked(worst, kept)
}

function checkPossible(count: number, expansions: readonly Expansion[], rules: SliceRules, keep: readonly string[][], work: Work) {
  work.left -= 1
  const most = maxSlices(expansions)
  if (count > most) throw new GameError('invalid', `These expansions allow at most ${most} slices.`, 'count')
  const tiered = tieredTiles(expansions)
  const pool = [...new Set([...Object.values(tiered).flat(), ...keep.flat()])]
  const holders = (test: (id: string) => boolean) => Math.min(count, pool.filter(test).length)
  if (rules.minAlpha > holders(has('alpha'))) throw blocked('alpha')
  if (rules.minBeta > holders(has('beta'))) throw blocked('beta')
  if (rules.minLegendary > holders(legendary)) throw blocked('legendary')
  if (rules.safePath > count) throw blocked('safePath')
  if (rules.frontPlanet > count) throw blocked('frontPlanet')
  if (rules.highNext > count) throw blocked('highNext')
}

function arranged(tiles: string[], rules: SliceRules, chance: Chance, work: Work): string[] | null {
  for (let i = 0; i < SLICE_TRIES && work.left > 0; i++) {
    work.left -= CHEAP
    const order = shuffle(tiles, chance)
    if (placementFails(order, rules).length === 0) return order
  }
  return null
}

function reshuffle(pools: Record<Tier, string[]>, chance: Chance, work: Work) {
  work.left -= CHEAP
  for (const tier of ['high', 'med', 'low', 'red'] as const) pools[tier] = shuffle(pools[tier], chance)
}

function toFront(pools: Record<Tier, string[]>, id: string) {
  const pool = pools[tierOf.get(id)!]
  pool.splice(pool.indexOf(id), 1)
  pool.unshift(id)
}

function drawSlice(pools: Record<Tier, string[]>, rules: SliceRules, chance: Chance, work: Work, wanted: (slice: string[]) => boolean = () => true, musts: readonly string[] = []): string[] | null {
  for (let i = 0; i < SLICE_TRIES && work.left > 0; i++) {
    for (const id of musts) toFront(pools, id)
    const picks = (['high', 'med', 'low', 'red', 'red'] as const).map((tier, n) => pools[tier][n === 4 ? 1 : 0])
    if (picks.some((id) => id === undefined)) {
      tally(work.slice, ['count'])
      return null
    }
    const slice = arranged(picks as string[], rules, chance, work)
    if (!slice && work.left <= 0) return null
    if (slice && !wanted(slice)) {
      reshuffle(pools, chance, work)
      continue
    }
    work.left -= 1
    work.draws++
    const fails = slice ? sliceFails(slice, rules) : ['anomalies']
    if (fails.length === 0) {
      for (const tier of ['high', 'med', 'low'] as const) pools[tier].shift()
      pools.red.splice(0, 2)
      return slice
    }
    tally(work.slice, fails)
    reshuffle(pools, chance, work)
  }
  return null
}

function freshPools(expansions: readonly Expansion[], used: ReadonlySet<string>, chance: Chance, work: Work): Record<Tier, string[]> {
  work.left -= 1
  const tiered = tieredTiles(expansions)
  const out = {} as Record<Tier, string[]>
  for (const tier of ['high', 'med', 'low', 'red'] as const) out[tier] = shuffle(tiered[tier].filter((id) => !used.has(id)), chance)
  return out
}

function serves(slice: readonly string[], failing: readonly string[], rules: SliceRules, all: readonly string[][]): number {
  let score = 0
  for (const rule of failing) {
    if (rule === 'alpha' && slice.some(has('alpha'))) score += 1
    if (rule === 'beta' && slice.some(has('beta'))) score += 1
    if (rule === 'safePath' && safePath(slice)) score += 1
    if (rule === 'frontPlanet' && frontPlanet(slice)) score += 1
    if (rule === 'highNext' && highNext(slice)) score += 1
    if (rule === 'legendary' && slice.some(legendary)) score += all.flat().filter(legendary).length > rules.maxLegendary ? -1 : 1
  }
  return score
}

const ROOM: Record<Tier, number> = { high: 1, med: 1, low: 1, red: 2 }

function needed(fails: readonly string[], others: readonly string[][], pools: Record<Tier, string[]>, rules: SliceRules, chance: Chance): string[] {
  const tests = { alpha: has('alpha'), beta: has('beta'), legendary } as const
  const short = shuffle((['alpha', 'beta', 'legendary'] as const).filter((rule) => fails.includes(rule) && (rule !== 'legendary' || others.flat().filter(legendary).length < rules.minLegendary)), chance)
  const musts: string[] = []
  for (const rule of short) {
    if (musts.some(tests[rule])) continue
    const room = (id: string) => musts.filter((m) => tierOf.get(m) === tierOf.get(id)).length < ROOM[tierOf.get(id)!]
    const holders = Object.values(pools).flat().filter((id) => tests[rule](id) && !musts.includes(id) && room(id))
    if (holders.length) musts.push(holders[chance.int(holders.length)]!)
  }
  return musts
}

function repaired(set: string[][], slots: readonly (string[] | null)[], pools: Record<Tier, string[]>, rules: SliceRules, chance: Chance, work: Work): string[][] | null {
  for (let repair = 0; work.left > 0; repair++) {
    work.left -= CHEAP
    work.last = [...set]
    const fails = setFails(set, rules)
    if (fails.length === 0) return work.last
    tally(work.set, fails)
    const drawn = slots.flatMap((slice, i) => (slice ? [] : [{ i, score: serves(set[i]!, fails, rules, set) }]))
    if (repair === REPAIRS || !drawn.length) return null
    const { i, score } = drawn.sort((a, b) => a.score - b.score || a.i - b.i)[0]!
    for (const id of set[i]!) pools[tierOf.get(id)!].push(id)
    reshuffle(pools, chance, work)
    const others = set.filter((_, j) => j !== i)
    const better = drawSlice(pools, rules, chance, work, (slice) => serves(slice, fails, rules, [...others, slice]) > score, needed(fails, others, pools, rules, chance))
    if (!better) return null
    set[i] = better
  }
  return null
}

function attempts(slots: readonly (string[] | null)[], expansions: readonly Expansion[], rules: SliceRules, chance: Chance, work: Work, times: number): string[][] | null {
  for (let attempt = 0; attempt < times && work.left > 0; attempt++) {
    const pools = freshPools(expansions, new Set(known(slots).flat()), chance, work)
    const made = slots.map((slice) => slice ?? drawSlice(pools, rules, chance, work))
    if (made.some((s) => s === null)) {
      work.short++
      continue
    }
    work.full++
    const set = repaired(made as string[][], slots, pools, rules, chance, work)
    if (set) return set
  }
  return null
}

function fill(slots: readonly (string[] | null)[], expansions: readonly Expansion[], rules: SliceRules, chance: Chance): string[][] {
  const work = newWork()
  checkPossible(slots.length, expansions, rules, known(slots), work)
  return attempts(slots, expansions, rules, chance, work, ATTEMPTS) ?? (() => { throw impossible(work, slots.some((s) => s !== null)) })()
}

export const makeSlices = (count: number, expansions: readonly Expansion[], rules: SliceRules, chance: Chance, keep: readonly string[][] = []): string[][] =>
  fill([...keep, ...Array.from({ length: Math.max(0, count - keep.length) }, () => null)], expansions, rules, chance)

const sameTiles = (a: readonly string[], b: readonly string[]) => [...a].sort().join() === [...b].sort().join()

export const rerollSlice = (slices: readonly string[][], index: number, expansions: readonly Expansion[], rules: SliceRules, chance: Chance): string[][] => {
  const work = newWork()
  const slots = slices.map((s, j) => (j === index ? null : s))
  checkPossible(slots.length, expansions, rules, known(slots), work)
  for (let i = 0; i < 5 && work.left > 0; i++) {
    const made = attempts(slots, expansions, rules, chance, work, ATTEMPTS)
    if (made && !sameTiles(made[index]!, slices[index]!)) return made
  }
  throw new GameError('conflict', 'No other slice meets the slice rules with the tiles that are left.')
}

export function keepPassing(slices: readonly string[][], expansions: readonly Expansion[], rules: SliceRules, chance: Chance): string[][] {
  const work = newWork()
  const slots = slices.map((s) => (sliceFails(s, rules).length === 0 ? s : null))
  checkPossible(slots.length, expansions, rules, slices, work)
  work.left -= slots.length
  for (;;) {
    const made = attempts(slots, expansions, rules, chance, work, REPAIR_ATTEMPTS)
    if (made) return made
    const failing = work.last ? setFails(work.last, rules) : []
    const candidates = slots.flatMap((slice, i) => (slice ? [{ i, score: serves(slice, failing, rules, work.last ?? []) }] : []))
    if (!candidates.length || work.left <= 0) throw impossible(work, false)
    slots[candidates.sort((a, b) => a.score - b.score || a.i - b.i)[0]!.i] = null
    work.last = null
  }
}

export const resized = (slices: readonly string[][], count: number, expansions: readonly Expansion[], rules: SliceRules, chance: Chance): string[][] =>
  count <= slices.length ? slices.slice(0, count) : makeSlices(count, expansions, rules, chance, slices)
