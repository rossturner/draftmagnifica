import { numberTables } from '../map/strings.ts'
import { drawableFrom, type Expansion } from '../map/tiles.ts'

export function readSlices(text: string, expansions: readonly Expansion[], size = 5): { slices: string[][] } | { line: number; message: string } {
  const allowed = new Set(drawableFrom(expansions).map((t) => t.id))
  const seen = new Set<string>()
  const slices: string[][] = []
  const lines = text.split('\n').map((l) => l.trim())
  for (const [i, line] of lines.entries()) {
    if (!line) continue
    const tiles = line.split(',').map((t) => t.trim().replace(/^0+(?=\d)/, '')).map((t) => numberTables.milty[t] ?? t)
    const line1 = i + 1
    if (tiles.length !== size) return { line: line1, message: `Line ${line1} has ${tiles.length} systems. A slice has ${size}.` }
    const wrong = tiles.find((t) => !allowed.has(t))
    if (wrong) return { line: line1, message: `Line ${line1}: system ${wrong} cannot be in a slice with the chosen expansions.` }
    const twice = tiles.find((t, n) => seen.has(t) || tiles.indexOf(t) !== n)
    if (twice) return { line: line1, message: `Line ${line1}: system ${twice} is used twice.` }
    tiles.forEach((t) => seen.add(t))
    slices.push(tiles)
  }
  return { slices }
}

export const writeSlices = (slices: readonly string[][]) => slices.map((s) => s.join(', ')).join('\n')
