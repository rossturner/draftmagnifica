import { CY, HEX, type Placed, type Plan } from './layout.ts'
import type { Tile } from '../../worker/map/tiles.ts'
import { factionIcon } from '../factions/links.ts'

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v))
const TRAIT: Record<string, string> = { cultural: '#4aa3ff', hazardous: '#e5484d', industrial: '#46c37b' }
export const SPEND = { res: '#E2B45A', inf: '#4aa3ff' }
export const WORM: Record<string, string[]> = { alpha: ['#f39a1f', 'α'], beta: ['#3fc060', 'β'], gamma: ['#e85a9b', 'γ'], delta: ['#4aa3ff', 'δ'], epsilon: ['#e5484d', 'ε'] }
const poly = (x: number, y: number, r: number, n: number, rot = -90) => Array.from({ length: n }, (_, i) => { const a = ((rot + (360 / n) * i) * Math.PI) / 180; return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}` }).join(' ')
const inside = (y: number, pad: number) => Math.max(Math.abs(y - CY), 0) / 1.732 + pad
const fitX = (x: number, y0: number, y1: number, half: number) => { const lim = Math.max(inside(y0, 9), inside(y1, 9)) + half; return lim > 100 ? 100 : clamp(x, lim, 200 - lim) }
const badge = (x: number, y: number, n: number, kind: 'r' | 'i', r: number) => {
  const c = kind === 'r' ? ['#1d1606', SPEND.res, '#f6d98b'] : ['#071a2e', SPEND.inf, '#a9d6ff']
  const tri = () => { const R = r * 1.78, f = 0.26, V = [180, -60, 60].map((a) => [x + R * 0.06 + R * Math.cos((a * Math.PI) / 180), y + R * Math.sin((a * Math.PI) / 180)]); return V.flatMap((v, i) => [V[(i + 2) % 3], V[(i + 1) % 3]].map((o) => `${(v[0] + (o[0] - v[0]) * f).toFixed(1)},${(v[1] + (o[1] - v[1]) * f).toFixed(1)}`)).join(' ') }
  const shape = `<polygon points="${kind === 'r' ? tri() : poly(x, y, r * 1.1, 6)}" fill="${c[0]}" stroke="${c[1]}" stroke-width="${Math.max(1.6, r * 0.13)}" stroke-linejoin="round"/>`
  return `${shape}<text x="${x}" y="${y + r * 0.44}" font-size="${r * 1.3}" font-weight="700" text-anchor="middle" fill="${c[2]}">${n}</text>`
}
const traitMark = (x: number, y: number, t: string) => {
  const c = TRAIT[t], g = (body: string) => `<g transform="translate(${x} ${y})"><circle r="7" fill="#060a14" opacity=".7"/>${body}</g>`
  if (t === 'cultural') return `<g transform="translate(${x} ${y})"><ellipse rx="7" ry="3.5" transform="rotate(38)" fill="none" stroke="#060a14" stroke-width="3.6"/><ellipse rx="7" ry="3.5" transform="rotate(38)" fill="none" stroke="${c}" stroke-width="1.9"/><circle cx="3.6" cy="-2.9" r="2.9" fill="#060a14"/><circle cx="3.6" cy="-2.9" r="1.9" fill="${c}"/></g>`
  if (t === 'hazardous') return `<g transform="translate(${x} ${y - 0.6})"><polygon points="-6.9,-4.2 -1.5,-4.2 0.0,-2.7 1.5,-4.2 6.9,-4.2 4.2,0.4 2.1,1.0 2.7,3.0 0.0,7.6 -2.7,3.0 -2.1,1.0 -4.2,0.4" fill="${c}" stroke="#060a14" stroke-width="1.6" stroke-linejoin="round" paint-order="stroke"/><path d="M0 -0.27 L-6.9 -4.2 M0 -0.27 L6.9 -4.2 M0 -0.27 L0 7.6" stroke="#060a14" stroke-width="1"/><circle cy="-0.27" r="2.5" fill="#060a14"/><circle cy="-0.27" r="1.5" fill="${c}"/></g>`
  return g(`<circle r="3.9" fill="none" stroke="${c}" stroke-width="1.5"/>` + [-90, 0, 90, 180].map((a) => `<rect x="-1.5" y="-6.4" width="3" height="2.4" transform="rotate(${a + 90})" fill="${c}"/>`).join('') + `<circle r="1.3" fill="${c}"/>`)
}
const techMark = (x: number, y: number, k: string, s: number) => `<circle cx="${x}" cy="${y}" r="${9.5 * s}" fill="#060a14" opacity=".75"/><image href="/tiles/tech/${k}.png" x="${x - 9 * s}" y="${y - 9 * s}" width="${18 * s}" height="${18 * s}"/>`
const legend = (x: number, y: number, r: number) => { const w = r * 0.66; return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="${r}" fill="#060a14" stroke="#c858c8" stroke-width="${(r * 0.2).toFixed(2)}"/><circle r="${w.toFixed(2)}" fill="#fff"/><path d="M${(-0.95 * w).toFixed(2)} ${(0.3 * w).toFixed(2)} A${w.toFixed(2)} ${w.toFixed(2)} 0 1 0 ${(0.9 * w).toFixed(2)} ${(-0.43 * w).toFixed(2)} Q${(0.05 * w).toFixed(2)} ${(-0.2 * w).toFixed(2)} ${(-0.95 * w).toFixed(2)} ${(0.3 * w).toFixed(2)}Z" fill="#060a14"/><circle r="${w.toFixed(2)}" fill="none" stroke="#fff" stroke-width="${(r * 0.09).toFixed(2)}"/></g>` }
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

const overlap = (a: number[], b: number[]) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]))
const SMALL: Record<string, number> = { 'Mez Lo Orz Fei Zsha': 0.8 }
const ABOVE: Record<string, number> = { 'Rigel III': 1, "El'Nath": 1 }
const BELOW: Record<string, number> = { 'The Watchtower': 1 }
const NUDGE: Record<string, number> = { 'Jeol Ir': -9, 'Rigel III': -24, 'Lazul Rex': -6 }, DROP: Record<string, number> = { 'Lazul Rex': 14 }
function label(p: Placed, boxes: number[][]) {
  const marks = p.trait.length, fs = SMALL[p.name] || 1, tw = p.name.length * 8 * fs, half = (tw + marks * 14) / 2
  let best: { x: number; y: number; cost: number; box: number[] } | null = null
  for (const [y, extra] of [[p.y - p.r - 6, 0], [p.by + 24, 6]]) {
    if (y < 12 || y > 169 || (extra && ABOVE[p.name]) || (!extra && BELOW[p.name])) continue
    for (const shift of ABOVE[p.name] ? [-200] : [0, 8, -8, 16, -16, 24, -24, 32, -32, 40, -40, 50, -50]) {
      const x = fitX(p.x + shift, y - 9, y, half), box = [x - half - 2, y - 10, x + half + 2, y + 3]
      const cost = boxes.reduce((sum, b) => sum + overlap(box, b), 0) + Math.abs(x - p.x) * 0.25 + extra
      if (!best || cost < best.cost) best = { x, y, cost, box }
    }
  }
  if (!ABOVE[p.name] && !BELOW[p.name]) for (const side of [1, -1]) { const y = p.y - 2, x = fitX(p.x + side * (p.r + half + 5), y - 9, y, half), box = [x - half - 2, y - 10, x + half + 2, y + 3]; const cost = boxes.reduce((sum, b) => sum + overlap(box, b), 0) + 14; if (!best || cost < best.cost) best = { x, y, cost, box } }
  if (!best) { const y = clamp(p.y, 14, 166); best = { x: fitX(p.x, y - 9, y, half), y, cost: 0, box: [0, 0, 0, 0] } }
  boxes.push(best.box)
  const y = best.y + (DROP[p.name] || 0), x = best.x + (NUDGE[p.name] || 0), tx = x - marks * 7
  let o = `<text x="${(marks ? tx + tw / 2 : tx).toFixed(1)}" y="${y.toFixed(1)}" font-size="${10.5 * fs}" font-weight="600" letter-spacing="${0.8 * fs}" text-anchor="${marks ? 'end' : 'middle'}" fill="#e6ecf8" stroke="#060a14" stroke-width="3" paint-order="stroke">${esc(p.name.toUpperCase())}</text>`
  p.trait.forEach((t, i) => { o += traitMark(tx + tw / 2 + 9.5 + 14 * i, y - 3.8, t) })
  return o
}
function info(p: Placed, far: boolean) {
  const many = far && p.crowd, br = far ? (many ? 17 : 21) : 10.5, dx = far ? (many ? 17.5 : 22) : 11.5
  const lr = p.leg ? br * 0.86 : 0, by = Math.min(far ? p.y + p.r * 0.9 + 3 : p.y + p.r - 1, 173.2 - br - 4), bx = fitX(p.x, by - br, by + br, dx + br + lr + 1) + lr + 1
  p.bx = bx; p.by = by; p.box = [bx - dx - br - 2 * lr - 2, by - br, bx + dx + br, by + br]
  let o = badge(bx - dx, by, p.res, 'r', br) + badge(bx + dx, by, p.inf, 'i', br)
  p.tech.forEach((k, i) => { const s = far ? 2.1 : 1.3, ty = p.y - (far ? p.r * 0.75 + 6 : 0) + (far ? 0 : i * 20 * s); o += techMark(Math.min(p.x + p.r * (far ? 0.9 : 1.05), 200 - inside(ty, 11 * s)) - (far ? (p.tech.length - 1 - i) * 20 * s : 0), ty, k, s) })
  if (p.leg) o += legend(bx - dx - br * 1.12 - lr, by, lr)
  return o
}
const worm = (kind: string, x: number, y: number, r: number) => {
  const [c, letter] = WORM[kind]
  let arms = ''
  for (let a = 0; a < 3; a++) { let d = ''; for (let i = 0; i <= 24; i++) { const t = i / 24, th = a * 2.094 + t * 4.4, rr = r * (0.3 + 0.9 * t); d += `${i ? 'L' : 'M'}${(x + rr * Math.cos(th)).toFixed(1)} ${(y + rr * Math.sin(th) * 0.82).toFixed(1)}` } arms += `<path d="${d}" fill="none" stroke="${c}" stroke-width="${r * 0.2}" stroke-linecap="round" opacity=".5"/>` }
  return `<circle cx="${x}" cy="${y}" r="${r * 1.2}" fill="${c}" opacity=".14"/>${arms}<circle cx="${x}" cy="${y}" r="${r * 0.5}" fill="#05070d" stroke="${c}" stroke-width="2.5"/><text x="${x}" y="${y + r * (kind === 'gamma' ? 0.14 : 0.24)}" font-size="${r * 0.72}" font-weight="800" text-anchor="middle" fill="${c}">${letter}</text>`
}
export const laneLine = (a: number, b: number) => { const pt = (i: number) => { const t = ((-90 + 60 * i) * Math.PI) / 180; return `${(100 + 86.6 * Math.cos(t)).toFixed(1)} ${(CY + 86.6 * Math.sin(t)).toFixed(1)}` }; const pa = pt(a), pb = pt(b), ctl = (p: string) => p.split(' ').map((v, i) => (+v + ((i ? CY : 100) - +v) * 0.62).toFixed(1)).join(' '); return `M${pa} C${ctl(pa)} ${ctl(pb)} ${pb}` }
const lanePath = (a: number, b: number) => { const d = laneLine(a, b); return `<path d="${d}" fill="none" stroke="#6CC7E6" stroke-width="16" opacity=".18"/><path d="${d}" fill="none" stroke="#6CC7E6" stroke-width="5" stroke-linecap="round"/>` }
const WIDEST_BORDER = 21.5
const CORNERS = [180, 0, 60, 120, 240]
function number(t: Tile, { all, planets, worms, rift }: Plan, names: readonly number[][], turn: number) {
  const half = t.id.length * 3.2, reach = 100 - WIDEST_BORDER - half
  const around = (x: number, y: number, r: number) => [x - r, y - r, x + r, y + r]
  const content = [...names, ...all.map((p) => p.box), ...all.flatMap((p) => p.tech.map((_, i) => around(p.x + p.r * 1.05, p.y + i * 26, 13))), ...worms.map(([, x, y, r]) => around(x, y, r * 1.2)), ...(rift ? [around(rift[0], rift[1], rift[2])] : []), ...(t.faction ? [[42, 137, 70, 165]] : [])]
  const discs = planets.map((p) => around(p.x, p.y, p.r * 0.85))
  const spots = (t.faction || t.lanes ? CORNERS.slice(0, 2) : CORNERS).map((angle, i) => {
    const x = 100 + reach * Math.cos((angle * Math.PI) / 180), y = CY + reach * Math.sin((angle * Math.PI) / 180), box = [x - half - 1, y - 5, x + half + 1, y + 5]
    const covered = (boxes: readonly number[][]) => boxes.reduce((sum, b) => sum + overlap(box, b), 0)
    return { x, y, cost: covered(content) + covered(discs) * 0.1 + i * 2 }
  })
  const { x, y } = spots.reduce((best, spot) => (spot.cost < best.cost ? spot : best))
  return `<text x="${x.toFixed(1)}" y="${(y + 3.6).toFixed(1)}" font-size="10" font-weight="600" text-anchor="middle" transform="rotate(${-60 * turn} ${x.toFixed(1)} ${y.toFixed(1)})" fill="#c3cde6" stroke="#060a14" stroke-width="2.5" paint-order="stroke">${t.id}</text>`
}
export function tileSVG(t: Tile, plan: Plan, far: boolean, turn = 0) {
  const { all, planets, worms, rift } = plan, border = t.type === 'green' ? '#3f7f5a' : '#2d4686'
  let o = `<svg viewBox="-3 -3 206 179.2"><image href="/tiles/${t.id}.webp" x="0" y="0" width="200" height="173.2" preserveAspectRatio="none"/>`
  if (t.lanes) t.lanes.forEach(([a, b]) => { o += lanePath(a, b) })
  const solo = far && !t.planets.length && t.worm.length === 1 && !rift && !t.anom.includes('supernova')
  const holes = worms.map(([k, x, y, r]) => (solo ? worm(k, 100, CY, 50) : worm(k, x, y, r))).join(''), mask = `wm${t.id}${far ? 'f' : 'n'}`
  o += planets.length && holes ? `<defs><mask id="${mask}"><rect x="-3" y="-3" width="206" height="179.2" fill="#fff"/>${planets.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="${p.r}"/>`).join('')}</mask></defs><g mask="url(#${mask})">${holes}</g>` : holes
  if (t.faction) o += `<image href="${factionIcon(t.faction)}" x="44" y="139" width="24" height="24"/>`
  all.forEach((p) => { o += info(p, far) })
  const names: number[][] = []
  if (!far) {
    const boxes = [...all.map((p) => p.box), ...all.map((p) => [p.x - p.r * 0.85, p.y - p.r * 0.85, p.x + p.r * 0.85, p.y + p.r * 0.85]), ...worms.map(([, x, y, r]) => [x - r * 0.7, y - r * 0.7, x + r * 0.7, y + r * 0.7])]
    all.forEach((p) => p.tech.forEach((_, i) => boxes.push([p.x + p.r - 11, p.y + i * 26 - 12, p.x + p.r + 13, p.y + i * 26 + 12])))
    if (rift) boxes.push([rift[0] - rift[2], rift[1] - rift[2], rift[0] + rift[2], rift[1] + rift[2]])
    if (t.faction) boxes.push([42, 137, 70, 165])
    const before = boxes.length
    all.forEach((p) => { o += label(p, boxes) })
    names.push(...boxes.slice(before))
  }
  o += `<polygon points="${HEX}" fill="none" stroke="${border}" stroke-width="2"/>`
  if (t.anom.length) { const V = [[50, 0], [150, 0], [200, CY], [150, 173.2], [50, 173.2], [0, CY]], inset = (p: number[]) => [p[0] + (100 - p[0]) * 0.035, p[1] + (CY - p[1]) * 0.035]; o += V.map((v, i) => { const a = V[(i + 5) % 6], b = V[(i + 1) % 6], f = 0.24, p = [[v[0] + (a[0] - v[0]) * f, v[1] + (a[1] - v[1]) * f], v, [v[0] + (b[0] - v[0]) * f, v[1] + (b[1] - v[1]) * f]].map(inset); return `<path d="M${p.map((q) => q.map((n) => n.toFixed(1)).join(' ')).join(' L')}" fill="none" stroke="#e0343c" stroke-width="${far ? 7 : 5}" stroke-linejoin="miter"/>` }).join('') }
  if (!far) o += number(t, plan, names, turn)
  return o + '</svg>'
}
