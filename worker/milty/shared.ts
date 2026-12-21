import { type Chance, shuffle } from '../draft/model.ts'
import type { Expansion } from '../map/tiles.ts'
import { blocked, checkCount, fill, makeSlices, mostFailed, newWork, REPAIRS, redrawn, rerollSlice, slotsFor, tally, type Work } from './make.ts'
import { nucleusBoard, nucleusFails, nucleusShared } from './nucleus.ts'
import { boardFails, has, legendary, onBoard, red, rulesForSlices, type SliceRules } from './rules.ts'
import { fixedSpaces, type Style } from './styles.ts'
import { leftover } from './tiers.ts'

export type Board = { slices: string[][]; fixed: Record<string, string> }

const DRAW = 1.2

export function sharedFails(style: Style, players: number, board: Board, rules: SliceRules): string[] {
  if (style === 'milty') return []
  if (style === 'nucleus') return nucleusFails(players, board, rules)
  return boardFails(players, board.slices, board.fixed, style, rules)
}

function drawFixed(players: number, slices: readonly string[][], expansions: readonly Expansion[], rules: SliceRules, chance: Chance, work: Work): Record<string, string> | null {
  const keys = fixedSpaces('eq', players)
  const spare = leftover(expansions, slices.flat())
  if (spare.length < keys.length) return null
  const top = onBoard(players, slices, 'eq')
  const owed = [{ test: has('alpha'), short: rules.minAlpha }, { test: has('beta'), short: rules.minBeta }, { test: legendary, short: rules.minLegendary }].map(({ test, short }) => ({ test, short: short - slices.flat().filter(test).length }))
  for (let i = 0; i < REPAIRS && work.left > 0; i++) {
    work.left -= DRAW
    const shuffled = shuffle(spare, chance)
    const musts: string[] = []
    for (const { test, short } of owed) musts.push(...shuffled.filter((id) => test(id) && !musts.includes(id)).slice(0, Math.max(0, short - musts.filter(test).length)))
    const drawn = shuffle([...musts, ...shuffled.filter((id) => !musts.includes(id))].slice(0, keys.length), chance)
    const fixed = Object.fromEntries(keys.map((key, n) => [key, drawn[n]!]))
    const fails = boardFails(players, slices, fixed, 'eq', rules, top)
    work.full++
    if (fails.length === 0) return fixed
    tally(work.set, fails)
  }
  return null
}

export function weakest(slices: readonly string[][], rules: SliceRules, work: Work, chance: Chance): number {
  const rule = mostFailed(work, 'reds')
  const all = slices.map((_, i) => i)
  if (rule === 'legendary') {
    const many = slices.flat().filter(legendary).length > rules.maxLegendary
    const choices = all.filter((i) => slices[i]!.some(legendary) === many)
    if (choices.length) return choices[chance.int(choices.length)]!
  }
  return all.sort((a, b) => slices[a]!.filter(red).length - slices[b]!.filter(red).length || a - b)[0] ?? -1
}

function eqBoard(players: number, count: number, expansions: readonly Expansion[], rules: SliceRules, chance: Chance): Board {
  const work = newWork(players)
  let slices = fill(slotsFor(count, []), expansions, rulesForSlices('eq', rules), chance, 'eq', new Set(), work)
  while (work.left > 0) {
    const fixed = drawFixed(players, slices, expansions, rules, chance, work)
    if (fixed) return { slices, fixed }
    const i = weakest(slices, rules, work, chance)
    if (i < 0) break
    slices = redrawn(slices.map((s, j) => (j === i ? null : s)), expansions, rulesForSlices('eq', rules), chance, 'eq', new Set(), work) ?? slices
  }
  throw blocked(mostFailed(work, 'reds'))
}

function eqShared(players: number, slices: string[][], expansions: readonly Expansion[], rules: SliceRules, chance: Chance): Board {
  const work = newWork()
  while (work.left > 0) {
    const fixed = drawFixed(players, slices, expansions, rules, chance, work)
    if (fixed) return { slices, fixed }
    if (!work.set.size) break
  }
  throw blocked(mostFailed(work, 'count'), 'shared')
}

export function makeBoard(style: Style, players: number, count: number, expansions: readonly Expansion[], rules: SliceRules, chance: Chance): Board {
  checkCount(count, expansions, style, players)
  if (style === 'milty') return { slices: makeSlices(count, expansions, rules, chance, [], 'milty', new Set(), newWork(players)), fixed: {} }
  if (style === 'nucleus') return nucleusBoard(players, count, expansions, rules, chance)
  return eqBoard(players, count, expansions, rules, chance)
}

export function rerollShared(style: Style, players: number, board: Board, expansions: readonly Expansion[], rules: SliceRules, chance: Chance): Board {
  if (style === 'milty') return board
  if (style === 'nucleus') return nucleusShared(players, board.slices, expansions, rules, chance)
  return eqShared(players, board.slices, expansions, rules, chance)
}

export function rerollSliceOn(style: Style, players: number, board: Board, index: number, expansions: readonly Expansion[], rules: SliceRules, chance: Chance): Board {
  const slices = rerollSlice(board.slices, index, expansions, rulesForSlices(style, rules), chance, style, new Set(Object.values(board.fixed)))
  const after = { slices, fixed: board.fixed }
  return sharedFails(style, players, after, rules).length === 0 ? after : rerollShared(style, players, after, expansions, rules, chance)
}
