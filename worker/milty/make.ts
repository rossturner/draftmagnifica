import { type Chance, GameError, shuffle } from '../draft/model.ts'
import type { Expansion } from '../map/tiles.ts'
import { frontPlanet, has, highNext, legendary, placementFails, safePath, setFails, sliceFails, type SliceRules } from './rules.ts'
import { type Style, tierChoices } from './styles.ts'
import { maxSlices, type Tier, tieredTiles, tierLimit, tierOf } from './tiers.ts'

const ATTEMPTS = 60
export const REPAIRS = 12
const REPAIR_ATTEMPTS = 8
const SLICE_TRIES = 40
const BUDGET = 300
export const CHEAP = 0.05

const reasons: Record<string, string> = {
  value: 'the slice value range',
  resources: 'the optimal resources',
  influence: 'the optimal influence',
  open: 'the open systems next to home',
  alpha: 'the alpha wormholes',
  beta: 'the beta wormholes',
  legendary: 'the legendary planets',
  safePath: 'no anomaly on the way to Mecatol Rex',
  frontPlanet: 'a planet system in front of home',
  highNext: 'a high-tier system next to home',
}

export interface Work {
  left: number
  slice: Map<string, number>
  set: Map<string, number>
  last: string[][] | null
  full: number
  short: number
  draws: number
  enough: number
  shortAfterEnough: number
}

export const newWork = (enough = Infinity): Work => ({ left: BUDGET, slice: new Map(), set: new Map(), last: null, full: 0, short: 0, draws: 0, enough, shortAfterEnough: 0 })
export const tally = (counts: Map<string, number>, fails: readonly string[]) => fails.forEach((fail) => counts.set(fail, (counts.get(fail) ?? 0) + 1))
const known = (slots: readonly (string[] | null)[]) => slots.filter((s): s is string[] => s !== null)

const BALANCE = ['reds', 'boardLegendary', 'wedges', 'planets']
const FIXED = ['anomalies', 'features']

export type Drawn = 'all' | 'kept' | 'shared'

export function blocked(rule: string, drawn: Drawn = 'all'): GameError {
  const refuse = (message: string) => new GameError('invalid', message, 'rules')
  if (rule === 'count') return new GameError('invalid', `Too few systems are left for ${drawn === 'shared' ? 'the shared systems' : 'this many slices'}. Choose fewer slices.`, 'count')
  if (drawn === 'shared') {
    if (BALANCE.includes(rule) || FIXED.includes(rule) || !reasons[rule]) return refuse('The shared systems drawn this time could not be balanced. Try again, and a new set will be drawn.')
    return refuse(`No shared systems meet the slice rules with these slices. Loosen the rule for ${reasons[rule]}.`)
  }
  const where = drawn === 'kept' ? 'and keeps the current slices' : 'with these expansions'
  if (BALANCE.includes(rule)) return refuse(`The ${drawn === 'kept' ? 'slices' : 'slices and shared systems'} drawn this time could not be balanced. Try again to draw a new set, or choose fewer slices.`)
  if (FIXED.includes(rule) || !reasons[rule]) return refuse(`No set of slices meets the slice rules ${where}. Choose fewer slices, or loosen the slice rules.`)
  return refuse(`No set of slices meets the slice rules ${where}. Loosen the rule for ${reasons[rule]}.`)
}

const MOSTLY = 0.8

const worstOf = (counts: Map<string, number>) => [...counts].sort((a, b) => b[1] - a[1])[0]
export const mostFailed = (work: Work, otherwise: string) => worstOf(work.set)?.[0] ?? otherwise

export const impossible = (work: Work, drawn: Drawn) => {
  if (work.short > work.full && 2 * work.shortAfterEnough > work.short) return new GameError('invalid', 'The slice rules cannot be met for this many slices. Choose fewer slices.', 'count')
  const slice = worstOf(work.slice)
  const sliceBlocks = !!slice && slice[1] >= MOSTLY * work.draws
  const [worst] = (work.set.size && work.full > work.short && !sliceBlocks ? worstOf(work.set) : slice) ?? ['value']
  return blocked(worst, drawn)
}

export function weighted<T extends { weight: number }>(choices: readonly T[], chance: Chance): T {
  if (choices.length === 1) return choices[0]!
  let at = chance.int(choices.reduce((sum, c) => sum + c.weight, 0))
  return choices.find((c) => (at -= c.weight) < 0)!
}

const tooMany = (count: number, most: number) => {
  if (count > most) throw new GameError('invalid', `These expansions allow at most ${most} slices.`, 'count')
}

export const checkCount = (count: number, expansions: readonly Expansion[], style: Style, players: number) => tooMany(count, maxSlices(expansions, style, players))

function checkPossible(count: number, expansions: readonly Expansion[], rules: SliceRules, keep: readonly string[][], work: Work, style: Style, used: ReadonlySet<string>) {
  work.left -= 1
  tooMany(count, tierLimit(expansions, style))
  const tiered = tieredTiles(expansions)
  const pool = [...new Set([...Object.values(tiered).flat().filter((id) => !used.has(id)), ...keep.flat()])]
  const holders = (test: (id: string) => boolean) => Math.min(count, pool.filter(test).length)
  if (rules.minAlpha > holders(has('alpha'))) throw blocked('alpha')
  if (rules.minBeta > holders(has('beta'))) throw blocked('beta')
  if (rules.minLegendary > holders(legendary)) throw blocked('legendary')
  if (rules.safePath > count) throw blocked('safePath')
  if (rules.frontPlanet > count) throw blocked('frontPlanet')
  if (rules.highNext > count) throw blocked('highNext')
}

function arranged(tiles: string[], rules: SliceRules, chance: Chance, work: Work, style: Style): string[] | null {
  for (let i = 0; i < SLICE_TRIES && work.left > 0; i++) {
    work.left -= CHEAP
    const order = shuffle(tiles, chance)
    if (placementFails(order, rules, style).length === 0) return order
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

const counted = (tiers: readonly Tier[]) => tiers.reduce((n, tier) => ({ ...n, [tier]: n[tier] + 1 }), { high: 0, med: 0, low: 0, red: 0 } as Record<Tier, number>)
const countsOf = new Map(Object.values(tierChoices).flat().map((c) => [c, counted(c.tiers)]))

function tiersFor(style: Style, musts: readonly string[], chance: Chance): readonly Tier[] {
  if (!musts.length) return weighted(tierChoices[style], chance).tiers
  const need = counted(musts.map((id) => tierOf.get(id)!))
  const fitting = tierChoices[style].filter((c) => (Object.keys(need) as Tier[]).every((tier) => countsOf.get(c)![tier] >= need[tier]))
  return weighted(fitting.length ? fitting : tierChoices[style], chance).tiers
}

export function drawSlice(pools: Record<Tier, string[]>, rules: SliceRules, chance: Chance, work: Work, style: Style = 'milty', wanted: (slice: string[]) => boolean = () => true, musts: readonly string[] = []): string[] | null {
  for (let i = 0; i < SLICE_TRIES && work.left > 0; i++) {
    for (const id of musts) toFront(pools, id)
    const tiers = tiersFor(style, musts, chance)
    const taken = { high: 0, med: 0, low: 0, red: 0 }
    const picks = tiers.map((tier) => pools[tier][taken[tier]++])
    if (picks.some((id) => id === undefined)) {
      tally(work.slice, ['count'])
      return null
    }
    const slice = arranged(picks as string[], rules, chance, work, style)
    if (!slice && work.left <= 0) return null
    if (slice && !wanted(slice)) {
      reshuffle(pools, chance, work)
      continue
    }
    work.left -= 1
    work.draws++
    const fails = slice ? sliceFails(slice, rules, style) : ['anomalies']
    if (fails.length === 0) {
      for (const tier of ['high', 'med', 'low', 'red'] as const) pools[tier].splice(0, taken[tier])
      return slice
    }
    tally(work.slice, fails)
    reshuffle(pools, chance, work)
  }
  return null
}

export function freshPools(expansions: readonly Expansion[], used: ReadonlySet<string>, chance: Chance, work: Work): Record<Tier, string[]> {
  work.left -= 1
  const tiered = tieredTiles(expansions)
  const out = {} as Record<Tier, string[]>
  for (const tier of ['high', 'med', 'low', 'red'] as const) out[tier] = shuffle(tiered[tier].filter((id) => !used.has(id)), chance)
  return out
}

function serves(slice: readonly string[], failing: readonly string[], rules: SliceRules, all: readonly string[][], style: Style): number {
  let score = 0
  for (const rule of failing) {
    if (rule === 'alpha' && slice.some(has('alpha'))) score += 1
    if (rule === 'beta' && slice.some(has('beta'))) score += 1
    if (rule === 'safePath' && safePath(slice, style)) score += 1
    if (rule === 'frontPlanet' && frontPlanet(slice, style)) score += 1
    if (rule === 'highNext' && highNext(slice, style)) score += 1
    if (rule === 'legendary' && slice.some(legendary)) score += all.flat().filter(legendary).length > rules.maxLegendary ? -1 : 1
  }
  return score
}

const roomIn = (style: Style): Record<Tier, number> => {
  const most = { high: 0, med: 0, low: 0, red: 0 }
  for (const c of tierChoices[style]) for (const [tier, n] of Object.entries(countsOf.get(c)!) as [Tier, number][]) most[tier] = Math.max(most[tier], n)
  return most
}

function needed(fails: readonly string[], others: readonly string[][], pools: Record<Tier, string[]>, rules: SliceRules, chance: Chance, style: Style): string[] {
  const ROOM = roomIn(style)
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

function repaired(set: string[][], slots: readonly (string[] | null)[], pools: Record<Tier, string[]>, rules: SliceRules, chance: Chance, work: Work, style: Style): string[][] | null {
  for (let repair = 0; work.left > 0; repair++) {
    work.left -= CHEAP
    work.last = [...set]
    const fails = setFails(set, rules, style)
    if (fails.length === 0) return work.last
    tally(work.set, fails)
    const drawn = slots.flatMap((slice, i) => (slice ? [] : [{ i, score: serves(set[i]!, fails, rules, set, style) }]))
    if (repair === REPAIRS || !drawn.length) return null
    const { i, score } = drawn.sort((a, b) => a.score - b.score || a.i - b.i)[0]!
    for (const id of set[i]!) pools[tierOf.get(id)!].push(id)
    reshuffle(pools, chance, work)
    const others = set.filter((_, j) => j !== i)
    const better = drawSlice(pools, rules, chance, work, style, (slice) => serves(slice, fails, rules, [...others, slice], style) > score, needed(fails, others, pools, rules, chance, style))
    if (!better) return null
    set[i] = better
  }
  return null
}

function attempts(slots: readonly (string[] | null)[], expansions: readonly Expansion[], rules: SliceRules, chance: Chance, work: Work, times: number, style: Style, used: ReadonlySet<string>): string[][] | null {
  for (let attempt = 0; attempt < times && work.left > 0; attempt++) {
    const pools = freshPools(expansions, new Set([...used, ...known(slots).flat()]), chance, work)
    const made = slots.map((slice) => slice ?? drawSlice(pools, rules, chance, work, style))
    if (made.some((s) => s === null)) {
      work.short++
      if (made.indexOf(null) >= work.enough) work.shortAfterEnough++
      continue
    }
    work.full++
    const set = repaired(made as string[][], slots, pools, rules, chance, work, style)
    if (set) return set
  }
  return null
}

export function fill(slots: readonly (string[] | null)[], expansions: readonly Expansion[], rules: SliceRules, chance: Chance, style: Style = 'milty', used: ReadonlySet<string> = new Set(), work: Work = newWork()): string[][] {
  checkPossible(slots.length, expansions, rules, known(slots), work, style, used)
  return attempts(slots, expansions, rules, chance, work, ATTEMPTS, style, used) ?? (() => { throw impossible(work, slots.some((s) => s !== null) ? 'kept' : 'all') })()
}

export const redrawn = (slots: readonly (string[] | null)[], expansions: readonly Expansion[], rules: SliceRules, chance: Chance, style: Style, used: ReadonlySet<string>, work: Work): string[][] | null =>
  attempts(slots, expansions, rules, chance, work, REPAIR_ATTEMPTS, style, used)

export const slotsFor = (count: number, keep: readonly string[][]): (string[] | null)[] => [...keep, ...Array.from({ length: Math.max(0, count - keep.length) }, () => null)]

export const makeSlices = (count: number, expansions: readonly Expansion[], rules: SliceRules, chance: Chance, keep: readonly string[][] = [], style: Style = 'milty', used: ReadonlySet<string> = new Set(), work: Work = newWork()): string[][] =>
  fill(slotsFor(count, keep), expansions, rules, chance, style, used, work)

const sameTiles = (a: readonly string[], b: readonly string[]) => [...a].sort().join() === [...b].sort().join()

export const rerollSlice = (slices: readonly string[][], index: number, expansions: readonly Expansion[], rules: SliceRules, chance: Chance, style: Style = 'milty', used: ReadonlySet<string> = new Set()): string[][] => {
  const work = newWork()
  const slots = slices.map((s, j) => (j === index ? null : s))
  checkPossible(slots.length, expansions, rules, known(slots), work, style, used)
  for (let i = 0; i < 5 && work.left > 0; i++) {
    const made = attempts(slots, expansions, rules, chance, work, ATTEMPTS, style, used)
    if (made && !sameTiles(made[index]!, slices[index]!)) return made
  }
  throw new GameError('conflict', 'No other slice meets the slice rules with the tiles that are left.')
}

export function keepPassing(slices: readonly string[][], expansions: readonly Expansion[], rules: SliceRules, chance: Chance, style: Style = 'milty', used: ReadonlySet<string> = new Set()): string[][] {
  const work = newWork()
  const slots = slices.map((s) => (sliceFails(s, rules, style).length === 0 ? s : null))
  checkPossible(slots.length, expansions, rules, slices, work, style, used)
  work.left -= slots.length
  for (;;) {
    const made = attempts(slots, expansions, rules, chance, work, REPAIR_ATTEMPTS, style, used)
    if (made) return made
    const failing = work.last ? setFails(work.last, rules, style) : []
    const candidates = slots.flatMap((slice, i) => (slice ? [{ i, score: serves(slice, failing, rules, work.last ?? [], style) }] : []))
    if (!candidates.length || work.left <= 0) throw impossible(work, 'all')
    slots[candidates.sort((a, b) => a.score - b.score || a.i - b.i)[0]!.i] = null
    work.last = null
  }
}

export const resized = (slices: readonly string[][], count: number, expansions: readonly Expansion[], rules: SliceRules, chance: Chance, style: Style = 'milty', used: ReadonlySet<string> = new Set()): string[][] =>
  count <= slices.length ? slices.slice(0, count) : makeSlices(count, expansions, rules, chance, slices, style, used)
