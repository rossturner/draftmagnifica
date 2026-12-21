import { type Chance, shuffle } from '../draft/model.ts'
import { type Expansion, tileById } from '../map/tiles.ts'
import { blocked, fill, makeSlices, mostFailed, newWork, REPAIRS, redrawn, rerollSlice, slotsFor, tally, type Work } from './make.ts'
import { nucleusBoard, nucleusFails, nucleusShared } from './nucleus.ts'
import { boardFails, legendary, onBoard, type SliceRules } from './rules.ts'
import { fixedSpaces, type Style } from './styles.ts'
import { leftover } from './tiers.ts'

export type Board = { slices: string[][]; fixed: Record<string, string> }

const DRAW = 0.6

const red = (id: string) => tileById.get(id)!.type === 'red'

export function sharedFails(style: Style, players: number, board: Board, rules: SliceRules): string[] {
  if (style === 'milty') return []
  if (style === 'nucleus') return nucleusFails(players, board, rules)
  return boardFails(players, onBoard(players, board.slices, style), board.fixed, rules.maxLegendary)
}

function drawFixed(players: number, slices: readonly string[][], expansions: readonly Expansion[], rules: SliceRules, chance: Chance, work: Work): Record<string, string> | null {
  const keys = fixedSpaces('eq', players)
  const spare = leftover(expansions, slices.flat())
  if (spare.length < keys.length) return null
  const top = onBoard(players, slices, 'eq')
  for (let i = 0; i < REPAIRS && work.left > 0; i++) {
    work.left -= DRAW
    const drawn = shuffle(spare, chance)
    const fixed = Object.fromEntries(keys.map((key, n) => [key, drawn[n]!]))
    const fails = boardFails(players, top, fixed, rules.maxLegendary)
    work.full++
    if (fails.length === 0) return fixed
    tally(work.set, fails)
  }
  return null
}

function weakest(slices: readonly string[][], kept: number, work: Work, chance: Chance): number {
  const rule = mostFailed(work, 'reds')
  const free = slices.map((_, i) => i).filter((i) => i >= kept)
  if (rule === 'boardLegendary') {
    const holders = free.filter((i) => slices[i]!.some(legendary))
    if (holders.length) return holders[chance.int(holders.length)]!
  }
  return free.sort((a, b) => slices[a]!.filter(red).length - slices[b]!.filter(red).length || a - b)[0] ?? -1
}

function eqBoard(players: number, count: number, expansions: readonly Expansion[], rules: SliceRules, chance: Chance, keep: readonly string[][]): Board {
  const work = newWork()
  let slices = fill(slotsFor(count, keep), expansions, rules, chance, 'eq', new Set(), work)
  while (work.left > 0) {
    const fixed = drawFixed(players, slices, expansions, rules, chance, work)
    if (fixed) return { slices, fixed }
    const i = weakest(slices, keep.length, work, chance)
    if (i < 0) break
    slices = redrawn(slices.map((s, j) => (j === i ? null : s)), expansions, rules, chance, 'eq', new Set(), work) ?? slices
  }
  throw blocked(mostFailed(work, 'reds'), keep.length > 0)
}

function eqShared(players: number, slices: string[][], expansions: readonly Expansion[], rules: SliceRules, chance: Chance): Board {
  const work = newWork()
  while (work.left > 0) {
    const fixed = drawFixed(players, slices, expansions, rules, chance, work)
    if (fixed) return { slices, fixed }
    if (!work.set.size) break
  }
  throw blocked(mostFailed(work, 'count'), true)
}

export function makeBoard(style: Style, players: number, count: number, expansions: readonly Expansion[], rules: SliceRules, chance: Chance, keep: readonly string[][] = []): Board {
  if (style === 'milty') return { slices: makeSlices(count, expansions, rules, chance, keep), fixed: {} }
  if (style === 'nucleus') return nucleusBoard(players, count, expansions, rules, chance, keep)
  return eqBoard(players, count, expansions, rules, chance, keep)
}

export function rerollShared(style: Style, players: number, board: Board, expansions: readonly Expansion[], rules: SliceRules, chance: Chance): Board {
  if (style === 'milty') return board
  if (style === 'nucleus') return nucleusShared(players, board.slices, expansions, rules, chance)
  return eqShared(players, board.slices, expansions, rules, chance)
}

export function rerollSliceOn(style: Style, players: number, board: Board, index: number, expansions: readonly Expansion[], rules: SliceRules, chance: Chance): Board {
  const slices = rerollSlice(board.slices, index, expansions, rules, chance, style, new Set(Object.values(board.fixed)))
  const after = { slices, fixed: board.fixed }
  return sharedFails(style, players, after, rules).length === 0 ? after : rerollShared(style, players, after, expansions, rules, chance)
}
