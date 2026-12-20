const CAPITAL = 0.73
const SLOPE = Math.sqrt(3)
const widthOf = (text: string) => [...text].reduce((sum, c) => sum + (/[iljtfrI.' ]/.test(c) ? 0.35 : /[mwMW]/.test(c) ? 0.9 : /[A-Z]/.test(c) ? 0.7 : 0.6), 0)

type Place = { size: number; least: number; top: number; lowest: number; edge: number }

export function fitInHexagon(text: string, { size, least, top, lowest, edge }: Place): { text: string; size: number; y: number } {
  const at = (s: number, shown: string) => Math.max(top, CAPITAL * s - (100 - edge - (widthOf(shown) * s) / 2) * SLOPE)
  for (let s = size; s >= least; s--) if (at(s, text) <= lowest) return { text, size: s, y: at(s, text) }
  let kept = text
  while (kept.length > 1 && at(least, `${kept}…`) > lowest) kept = kept.slice(0, -1).trimEnd()
  return { text: `${kept}…`, size: least, y: at(least, `${kept}…`) }
}
