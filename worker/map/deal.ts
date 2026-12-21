import { type Chance, shuffle } from '../draft/model.ts'
import { type GameMap, spaceKey } from './spaces.ts'
import { drawableFrom, type Expansion, type Tile, tileById } from './tiles.ts'
import { excess, gapOf, isOpen, type Layout, measure, missingStarts, type Problem, problemsIn, type Weights } from './value.ts'

export type DealOptions = { expansions: readonly Expansion[]; pairs: boolean; redShare: number; minAlpha: number; minBeta: number; minLegendary: number; maxLegendary: number | null }

export const usualRedShare = (seats: number) => (seats > 6 ? 1 / 3 : 2 / 5)

const legendary = (tile: Tile) => tile.planets.some((p) => p.leg)
const paired = ['alpha', 'beta']
const sharesPaired = (tile: Tile) => tile.worm.some((worm) => paired.includes(worm))
const sameColourFirst = (type: string) => (a: Tile, b: Tile) => Number(a.type !== type) - Number(b.type !== type)

function lonely(tile: Tile, all: readonly Tile[]) {
  return paired.some((worm) => tile.worm.includes(worm) && all.filter((t) => t.worm.includes(worm)).length < 2)
}

function lonelyCount(chosen: readonly Tile[], kept: readonly Tile[]) {
  const all = [...chosen, ...kept]
  return chosen.filter((tile) => lonely(tile, all)).length
}

function pairOne(chosen: Tile[], kept: readonly Tile[], pool: readonly Tile[]): boolean {
  const before = lonelyCount(chosen, kept)
  const spare = pool.filter((t) => !chosen.includes(t))
  for (let i = 0; i < chosen.length; i++) {
    const tile = chosen[i]!
    if (!lonely(tile, [...chosen, ...kept])) continue
    const plain = spare.filter((t) => !t.worm.length).sort(sameColourFirst(tile.type))
    const carriers = spare.filter((t) => t.worm.some((worm) => tile.worm.includes(worm) && paired.includes(worm))).sort(sameColourFirst(tile.type))
    const places = chosen.map((_, j) => j).filter((j) => !sharesPaired(chosen[j]!))
    const swaps = carriers.flatMap((replacement) => [...places].sort((a, b) => sameColourFirst(replacement.type)(chosen[a]!, chosen[b]!)).map((slot): [number, Tile] => [slot, replacement]))
    const sameColour = (trade: [number, Tile], old: Tile) => trade[1].type === old.type
    const trades: [number, Tile][] = [
      ...plain.filter((t) => t.type === tile.type).map((t): [number, Tile] => [i, t]),
      ...swaps.filter((trade) => sameColour(trade, chosen[trade[0]]!)),
      ...plain.filter((t) => t.type !== tile.type).map((t): [number, Tile] => [i, t]),
      ...swaps.filter((trade) => !sameColour(trade, chosen[trade[0]]!)),
    ]
    for (const [slot, replacement] of trades) {
      const old = chosen[slot]!
      chosen[slot] = replacement
      if (lonelyCount(chosen, kept) < before) return true
      chosen[slot] = old
    }
  }
  return false
}

function atLeast(wanted: number, counts: (tile: Tile) => boolean, replaceable: (tile: Tile) => boolean, chosen: Tile[], held: readonly Tile[], pool: readonly Tile[]) {
  let missing = wanted - [...chosen, ...held].filter(counts).length
  while (missing-- > 0) {
    const places = chosen.map((_, i) => i).filter((i) => !counts(chosen[i]!) && replaceable(chosen[i]!))
    const trades = pool.filter((t) => counts(t) && !chosen.includes(t)).flatMap((t) => places.map((i) => ({ i, t })))
    const trade = trades.find(({ i, t }) => t.type === chosen[i]!.type) ?? trades[0]
    if (!trade) return
    chosen[trade.i] = trade.t
  }
}

function choose(count: number, held: readonly Tile[], options: DealOptions, chance: Chance): Tile[] {
  let room = options.maxLegendary === null ? Infinity : Math.max(0, options.maxLegendary - held.filter(legendary).length)
  const pool: Tile[] = []
  for (const tile of shuffle(drawableFrom(options.expansions).filter((t) => !held.includes(t)), chance)) {
    if (legendary(tile) && room === 0) continue
    if (legendary(tile)) room--
    pool.push(tile)
  }
  const red = pool.filter((t) => t.type === 'red')
  const blue = pool.filter((t) => t.type === 'blue')
  const heldReds = held.filter((t) => t.type === 'red').length
  const wanted = Math.max(0, Math.round((count + held.length) * options.redShare) - heldReds)
  const reds = Math.min(red.length, count, Math.max(wanted, count - blue.length))
  const chosen = [...red.slice(0, reds), ...blue.slice(0, count - reds)]
  const free = (tile: Tile) => !sharesPaired(tile)
  for (const [worm, least] of [['alpha', options.minAlpha], ['beta', options.minBeta]] as const) {
    atLeast(options.pairs && least === 1 ? 2 : least, (t) => t.worm.includes(worm), free, chosen, held, pool)
  }
  if (options.pairs) {
    let moved = true
    while (moved) moved = pairOne(chosen, held, pool)
  }
  atLeast(Math.min(options.minLegendary, options.maxLegendary ?? Infinity), legendary, free, chosen, held, pool.filter(free))
  return chosen
}

const cost = (problems: readonly Problem[]) => problems.reduce((sum, p) => sum + (p.kind === 'start' ? p.missing : 1), 0)

function arrange(base: Record<string, string>, open: readonly string[], chosen: readonly Tile[], layout: Layout, target: number, chance: Chance) {
  const trial = { ...base }
  const order = shuffle(open, chance)
  chosen.forEach((tile, i) => (trial[order[i]!] = tile.id))
  const movableIn = (p: Problem) => (p.kind === 'start' ? layout.starts.find((s) => s.seat === p.seat)!.systems.filter((key) => !isOpen(trial[key])) : p.between).filter((key) => open.includes(key))
  let found = problemsIn(trial, layout)
  for (let step = 0; step < 600 && cost(found) > target; step++) {
    const movable = found.map(movableIn).find((keys) => keys.length)
    if (!movable) break
    const a = movable[chance.int(movable.length)]!
    const b = open[chance.int(open.length)]!
    exchange(trial, a, b)
    const next = problemsIn(trial, layout)
    if (cost(next) > cost(found)) exchange(trial, a, b)
    else found = next
  }
  return { tiles: trial, problems: cost(found) }
}

export function deal(map: GameMap, kept: ReadonlySet<string>, options: DealOptions, chance: Chance): { map: GameMap; short: number } {
  const open = map.spaces.filter((s) => s.kind === 'system' && !(kept.has(spaceKey(s)) && map.tiles[spaceKey(s)])).map(spaceKey)
  const tiles = Object.fromEntries(Object.entries(map.tiles).filter(([key]) => !open.includes(key)))
  const held = Object.values(tiles).map((id) => tileById.get(id)!)
  const layout = measure(map)
  const target = cost(problemsIn(tiles, layout))
  let best: { tiles: Record<string, string>; problems: number; short: number } | null = null
  for (let attempt = 0; attempt < 12 && (!best || best.problems > target); attempt++) {
    const chosen = choose(open.length, held, options, chance)
    const trial = arrange(tiles, open, chosen, layout, target, chance)
    if (!best || trial.problems < best.problems) best = { tiles: trial.tiles, problems: trial.problems, short: open.length - chosen.length }
  }
  return { map: { ...map, tiles: best!.tiles }, short: best!.short }
}

function exchange(tiles: Record<string, string>, a: string, b: string) {
  const [first, second] = [tiles[a], tiles[b]]
  if (second) tiles[a] = second
  else delete tiles[a]
  if (first) tiles[b] = first
  else delete tiles[b]
}

const spread = (values: readonly number[]) => {
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length
  return values.reduce((sum, v) => sum + (v - mean) ** 2, 0)
}

const CLOSE = 0.3
const SHUFFLES = 20
const SHUFFLED = 3
const TRIES = 30
const BEYOND = 5

export function* balance(map: GameMap, locked: ReadonlySet<string>, weights: Weights, chance: Chance): Generator<GameMap | null> {
  const layout = measure(map, weights)
  const { starts, values, holdings } = layout
  const keys = map.spaces.filter((s) => s.kind === 'system').map(spaceKey).filter((key) => map.tiles[key] && !locked.has(key))
  const score = (tiles: Record<string, string>) => {
    const now = values(tiles)
    const over = excess(holdings(tiles))
    return { missing: missingStarts(tiles, starts), over, gap: gapOf(now), spread: spread(now) }
  }
  type Score = ReturnType<typeof score>
  const better = (a: Score, b: Score) => {
    if (a.missing !== b.missing) return a.missing < b.missing
    const change = BEYOND * (a.over - b.over) + a.gap - b.gap
    return change < -1e-9 || (change < 1e-9 && a.spread < b.spread - 1e-9)
  }
  const clashes = (tiles: Record<string, string>) => problemsIn(tiles, layout).filter((p) => p.kind !== 'start').length
  const allowed = clashes(map.tiles)

  const bestSwap = (tiles: Record<string, string>, now: Score) => {
    let best = now
    let swap: [string, string] | null = null
    for (let i = 0; i < keys.length; i++) {
      for (let j = i + 1; j < keys.length; j++) {
        exchange(tiles, keys[i]!, keys[j]!)
        const then = score(tiles)
        if (better(then, best) && clashes(tiles) <= allowed) {
          best = then
          swap = [keys[i]!, keys[j]!]
        }
        exchange(tiles, keys[i]!, keys[j]!)
      }
    }
    if (swap) exchange(tiles, ...swap)
    return swap && best
  }

  const shuffled = (from: Record<string, string>) => {
    const tiles = { ...from }
    for (let n = 0; n < SHUFFLED; n++) {
      for (let attempt = 0; attempt < TRIES; attempt++) {
        const [a, b] = [keys[chance.int(keys.length)]!, keys[chance.int(keys.length)]!]
        exchange(tiles, a, b)
        if (clashes(tiles) <= allowed) break
        exchange(tiles, a, b)
      }
    }
    return tiles
  }

  let tiles = { ...map.tiles }
  let now = score(tiles)
  for (let next = bestSwap(tiles, now); next; next = bestSwap(tiles, now)) {
    now = next
    yield { ...map, tiles: { ...tiles } }
  }
  for (let n = 0; n < SHUFFLES && keys.length > 1 && (now.missing || now.over || now.gap > CLOSE); n++) {
    const trial = shuffled(tiles)
    let then = score(trial)
    for (let next = bestSwap(trial, then); next; next = bestSwap(trial, then)) {
      then = next
      yield null
    }
    if (!better(then, now)) continue
    tiles = trial
    now = then
    yield { ...map, tiles: { ...tiles } }
  }
}
