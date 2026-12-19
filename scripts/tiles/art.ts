import { CY, HEX, type Plan } from './layout.ts'
import { rng } from './noise.ts'
import { AIR, FX, KIND, paintCorona, paintNebula, paintPlanet, paintRift, paintRock, paintScar, paintSpace } from './paint.ts'
import { dataUrl } from './png.ts'
import { type Tile } from './tiles.ts'

const DEFS = `<linearGradient id="stGold" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#6e420c"/><stop offset=".3" stop-color="#eab84a"/><stop offset=".42" stop-color="#fff1b4"/><stop offset=".62" stop-color="#d9982c"/><stop offset="1" stop-color="#5e370a"/></linearGradient><radialGradient id="stDisc" cx=".42" cy=".35" r=".7"><stop offset="0" stop-color="#9a3658"/><stop offset=".6" stop-color="#4c1830"/><stop offset="1" stop-color="#220a16"/></radialGradient><linearGradient id="stHull" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#1c0812"/><stop offset=".4" stop-color="#7a2a48"/><stop offset=".55" stop-color="#5a1c36"/><stop offset="1" stop-color="#12050b"/></linearGradient><radialGradient id="stGlow"><stop offset="0" stop-color="#ffc060" stop-opacity=".5"/><stop offset="1" stop-color="#ff9030" stop-opacity="0"/></radialGradient><filter id="stblur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
<radialGradient id="bg" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#17306a"/><stop offset="1" stop-color="#0a1330"/></radialGradient>
<radialGradient id="sglow"><stop offset=".5" stop-color="#ffb52e" stop-opacity=".9"/><stop offset="1" stop-color="#e8540a" stop-opacity="0"/></radialGradient>
<radialGradient id="sg"><stop offset="0" stop-color="#9fd0ff" stop-opacity=".75"/><stop offset=".35" stop-color="#4a9bff" stop-opacity=".28"/><stop offset="1" stop-color="#4a9bff" stop-opacity="0"/></radialGradient>
<clipPath id="hexclip"><polygon points="50,0 150,0 200,86.6 150,173.2 50,173.2 0,86.6"/></clipPath>`
const STATION = (() => {
  const k = 'stroke="#060a14" stroke-width=".9" stroke-linejoin="round"'
  const tiers = [[14, 12.5, -1, -10], [10.5, 9, -10, -18], [6.5, 5.5, -18, -25]]
  let o = `<ellipse cy="-2" rx="34" ry="32" fill="#060a14" opacity=".45" filter="url(#stblur)"/><circle cy="-12" r="30" fill="url(#stGlow)"/>`
  o += `<path d="M-15 4H15L9.5 14 5.5 26 0 37-5.5 26-9.5 14Z" fill="url(#stHull)" ${k}/><path d="M-11 11H11M-7 20H7M0 6V34" stroke="#e5484d" stroke-width=".6" opacity=".55"/><path d="M-9.5 14 -15 19 -8 17ZM9.5 14 15 19 8 17Z" fill="#7a2a44" ${k}/><circle cy="37" r="1.1" fill="#ffd9a0"/>`
  o += [-1, 1].map((d) => `<path d="M${d * 28} -0.5H${d * 38}L${d * 39} 1.5 ${d * 38} 3.5H${d * 28}Z" fill="url(#stHull)" ${k}/><circle cx="${d * 39}" cy="1.5" r="1.2" fill="#7fe0ff"/>`).join('')
  o += `<ellipse cy="4.5" rx="30" ry="8.6" fill="#16060e" ${k}/><ellipse cy="1.5" rx="30" ry="8" fill="url(#stDisc)" stroke="#e5484d" stroke-width="1"/><ellipse cy="1.5" rx="23" ry="5.9" fill="none" stroke="#ff8a7a" stroke-width=".5" opacity=".6"/><ellipse cy="1.5" rx="18.5" ry="4.6" fill="#1c0812" opacity=".7"/>`
  for (let a = 12; a <= 168; a += 13) o += `<circle cx="${(30 * Math.cos((a * Math.PI) / 180)).toFixed(1)}" cy="${(1.5 + 8 * Math.sin((a * Math.PI) / 180)).toFixed(1)}" r=".85" fill="${a % 2 ? '#ffe2a8' : '#7fe0ff'}"/>`
  o += [[-25, -13], [-19.5, -22], [19.5, -22], [25, -13]].map(([x, h]) => `<path d="M${x - 1.3} 0L${x} ${h}L${x + 1.3} 0Z" fill="url(#stGold)" ${k}/><circle cx="${x}" cy="${h}" r=".9" fill="#ff7a6a"/>`).join('')
  o += `<ellipse cy="-1" rx="16" ry="4" fill="#8a5a18" ${k}/>`
  const R = rng(4242)
  tiers.forEach(([b, t, y0, y1]) => {
    o += `<path d="M${-b} ${y0}L${-t} ${y1}H${t}L${b} ${y0}Z" fill="url(#stGold)" ${k}/><path d="M${-t} ${y1 + 0.6}H${t}" stroke="#fff3c0" stroke-width=".7" opacity=".85"/><path d="M${-b + 0.6} ${y0 - 0.5}H${b - 0.6}" stroke="#5a3408" stroke-width=".7" opacity=".7"/>`
    for (let y = y1 + 2.2; y < y0 - 1.6; y += 2.7) for (let x = -t + 1.6; x < t - 1.2; x += 2.5) o += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="1.3" height="1.5" fill="${R() < 0.3 ? '#fffbe0' : '#6a3c0a'}" opacity="${R() < 0.3 ? 1 : 0.75}"/>`
  })
  o += `<path d="M-4.6 -25A4.6 5.4 0 0 1 4.6 -25Z" fill="url(#stGold)" ${k}/><path d="M-2.6 -27.6A3.4 3.6 0 0 1 0.2 -29.6" fill="none" stroke="#fff6d0" stroke-width=".8" stroke-linecap="round"/><path d="M0 -30V-39" stroke="#f2cc70" stroke-width="1" stroke-linecap="round"/><path d="M-2 -33H2M-1.2 -35.5H1.2" stroke="#f2cc70" stroke-width=".6"/><circle cy="-39.5" r="2.4" fill="#ff5a4a" opacity=".35"/><circle cy="-39.5" r="1.1" fill="#ffb0a0"/>`
  return o
})()
const station = (x: number, y: number) => `<g transform="translate(${x} ${y - 1}) scale(1.08)">${STATION}</g>`
function rocks(seed: number, occ: number[][]) {
  const R = rng(seed), placed = occ.map((o) => [o[0], o[1], o[2] - 2])
  let o = '', n = 0, tries = 0
  while (n < 26 && tries++ < 1400) {
    const s = n < 3 ? 21 + R() * 9 : n < 8 ? 11 + R() * 7 : 3 + R() * 5.5, x = 10 + R() * 180, y = 8 + R() * 158
    if (Math.abs(y - CY) > 85 - s * 0.6 || Math.abs(x - 100) > 98 - Math.abs(y - CY) / 1.732 - s * 0.6) continue
    if (placed.some(([a, b, c]) => Math.hypot(a - x, b - y) < (c + s) * 0.78)) continue
    placed.push([x, y, s]); n++
    o += `<image href="${dataUrl(paintRock(seed * 31 + n, s > 20 ? 110 : s > 10 ? 72 : 36))}" x="${(x - s).toFixed(1)}" y="${(y - s).toFixed(1)}" width="${(s * 2).toFixed(1)}" height="${(s * 2).toFixed(1)}" clip-path="url(#hexclip)"/>`
  }
  return o
}
const RINGCOL: Record<string, string> = { Velnor: '#6fb46a' }
const RINGS: Record<string, (number | (number | string)[])[]> = { Garbozia: [[-38, 1.26, 0.6, 0, 1, 0.34, 2.2, '#b9a888'], [-38, 1.34, 0.64, 0, 1, 0.22, 1, '#d8cfb4'], [-38, 1.42, 0.68, 0, 1, 0.4, 2.8, '#958c78'], [-38, 1.52, 0.73, 0, 1, 0.26, 1.2, '#d8cfb4'], [-38, 1.6, 0.77, 0, 1, 0.36, 2, '#bdb092'], [-38, 1.7, 0.82, 0, 1, 0.2, 1, '#d8cfb4']], 'Archon Vail': [-16], Perimeter: [[-24, 1.72, 0.6, 1], [34, 1.68, 0.56, 1]], Ang: [-8], Vorhal: [-10], Arcturus: [-12], Velnor: [-8], Cronos: [-20], Tempesta: [-24], Tarana: [-14] }
const HALO: Record<string, number> = { Acheron: 1, Nestphar: 1 }
export function artSVG(t: Tile, plan: Plan, width: number) {
  const { seed, planets, stations, rift, occ } = plan
  let o = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 173.2" width="${width}" height="${Math.round(width * 0.866)}" preserveAspectRatio="none"><defs>${DEFS}</defs><g clip-path="url(#hexclip)"><polygon points="${HEX}" fill="url(#bg)"/><image href="${dataUrl(paintSpace(seed))}" x="0" y="0" width="200" height="173.2" preserveAspectRatio="none" clip-path="url(#hexclip)"/>`
  const R = rng(seed * 13)
  for (let i = 0; i < 46; i++) { const x = R() * 200, y = R() * 173.2; if (Math.abs(x - 100) > 98 - Math.abs(y - CY) / 1.732) continue; const sr = 0.35 + R() * 0.8, so = 0.3 + R() * 0.6; if (i % 7 === 3) o += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(sr * 5 + 2).toFixed(1)}" fill="url(#sg)" clip-path="url(#hexclip)"/>`; o += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${sr.toFixed(2)}" fill="#fff" opacity="${(i % 7 === 3 ? 0.95 : so).toFixed(2)}"/>` }
  for (const kind of ['nebula', 'entropic_scar']) if (t.anom.includes(kind)) o += `<image href="${dataUrl(kind === 'nebula' ? paintNebula(seed, !t.planets.length) : paintScar(seed, t.planets.length > 0))}" x="0" y="0" width="200" height="173.2" preserveAspectRatio="none" clip-path="url(#hexclip)"/>`
  if (t.anom.includes('supernova')) { const sun = { r: 46, cols: ['#7a1500', '#e8540a', '#ffb52e', '#fff3b0'], pc: [], gi: '' }; o += `<circle cx="100" cy="${CY}" r="76" fill="url(#sglow)" opacity=".55"/><image href="${dataUrl(paintCorona(seed))}" x="-4.5" y="${CY - 104.5}" width="209" height="209" clip-path="url(#hexclip)"/><image href="${dataUrl(paintPlanet(sun, seed, 'sun'))}" x="54" y="${CY - 46}" width="92" height="92"/>` }
  if (t.anom.includes('asteroid_field')) o += rocks(seed, occ)
  if (rift) o += `<image href="${dataUrl(paintRift(seed))}" x="${rift[0] - rift[2] * 3.2}" y="${rift[1] - rift[2] * 3.2}" width="${rift[2] * 6.4}" height="${rift[2] * 6.4}" clip-path="url(#hexclip)"/>`
  planets.forEach((p, i) => {
    const kind = p.name === 'Mecatol Rex' ? 'mecatol' : KIND[p.name] || 'barren', href = dataUrl(paintPlanet(p, seed + i * 101, kind))
    const ring = (front: boolean) => `<g clip-path="url(#hexclip)">` + (RINGS[p.name] || []).map((spec) => { const [a, rx = 1.62, ry = 0.36, two = 0, flip = 0, op = 0.85, sw = 3, tint] = (Array.isArray(spec) ? spec : [spec]) as [number, number?, number?, number?, number?, number?, number?, string?], col = tint || (two ? '#cfc88a' : RINGCOL[p.name] || p.cols[2]), el = (k: number, w: number) => `<ellipse cx="${p.x}" cy="${p.y}" rx="${p.r * rx * k}" ry="${p.r * ry * k}" fill="none" stroke="${col}" stroke-width="${w}" opacity="${op}"/>`; return `<g transform="rotate(${a} ${p.x} ${p.y})"${front ? ` clip-path="url(#c${flip ? 'u' : ''}${gid})"` : ''}>${two ? el(1, 1.6) + el(0.93, 1.1) : el(1, sw)}</g>` }).join('') + '</g>'
    const rings = ring(false)
    const gid = `g${t.id}_${i}`
    if (FX[p.name]) o += `<image href="${dataUrl(FX[p.name](seed, p.x, p.y, p.r))}" x="0" y="0" width="200" height="173.2" preserveAspectRatio="none" clip-path="url(#hexclip)"/>`
    if (HALO[p.name]) o += `<defs><radialGradient id="${gid}"><stop offset=".55" stop-color="${p.cols[2]}" stop-opacity=".75"/><stop offset="1" stop-color="${p.cols[1]}" stop-opacity="0"/></radialGradient></defs><circle cx="${p.x}" cy="${p.y}" r="${p.r * 1.5}" fill="url(#${gid})"/>`
    o += rings + `<circle cx="${p.x}" cy="${p.y}" r="${p.r + 3.5}" fill="${p.cols[3]}" opacity="${AIR[kind] * 0.3}"/><image href="${href}" x="${p.x - p.r}" y="${p.y - p.r}" width="${2 * p.r}" height="${2 * p.r}"/>`
    if (FX[p.name]) o += `<image href="${dataUrl(FX[p.name](seed, p.x, p.y, p.r, true))}" x="0" y="0" width="200" height="173.2" preserveAspectRatio="none" clip-path="url(#hexclip)"/>`
    if (rings) o += `<defs><clipPath id="c${gid}"><rect x="${p.x - 2.4 * p.r}" y="${p.y}" width="${4.8 * p.r}" height="${p.r * 2.4}"/></clipPath><clipPath id="cu${gid}"><rect x="${p.x - 2.4 * p.r}" y="${p.y - p.r * 2.4}" width="${4.8 * p.r}" height="${p.r * 2.4}"/></clipPath></defs>${ring(true)}`
  })
  stations.forEach((p) => { o += station(p.x, p.y) })
  return o + '</g></svg>'
}
