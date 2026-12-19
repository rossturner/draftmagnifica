import { layout } from './layout.ts'
import { esc, tileSVG } from '../../src/map/overlay.ts'
import { sets, tiles, type Tile } from './tiles.ts'

const style = `
  body { margin:0; background:#0A0E19; color:#e6ecf8; font-family:Inter,system-ui,sans-serif; }
  main { padding:24px 28px 80px; }
  h1 { margin:0 0 6px; font-size:26px; color:#E2B45A; letter-spacing:.04em; }
  h2 { margin:40px 0 12px; font-size:19px; color:#E2B45A; letter-spacing:.04em; scroll-margin-top:48px; }
  p { margin:0 0 12px; color:#b9c3da; max-width:900px; line-height:1.5; }
  nav { position:sticky; top:0; background:#0A0E19ee; padding:10px 0; z-index:2; display:flex; gap:16px; flex-wrap:wrap; }
  nav a { color:#6CC7E6; text-decoration:none; font-size:14px; }
  .grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(610px,1fr)); gap:12px; }
  .card { background:#131A2B; border:1px solid #26324f; border-radius:10px; padding:10px 12px; content-visibility:auto; contain-intrinsic-size:auto 270px; }
  .card b { font-size:13px; color:#dfe6f5; }
  .card span { font-size:12px; color:#7f8bb0; margin-left:8px; }
  .row { display:flex; gap:14px; align-items:center; margin-top:8px; }
  .hexbox { aspect-ratio:200/173.2; width:230px; flex:none; }
  .hexbox.small { width:100px; }
  .hexbox img { width:100%; height:100%; object-fit:cover; display:block; clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%); }
  .hexbox .none { height:100%; display:flex; align-items:center; justify-content:center; color:#7f8bb0; font-size:12px; border:1px dashed #33426a; border-radius:8px; }
  svg { display:block; width:100%; height:100%; overflow:visible; }
  .cap { display:flex; gap:14px; font-size:11px; color:#7f8bb0; margin-top:4px; }
  .cap div { width:230px; text-align:center; } .cap div:last-child { width:100px; }
`

function describe(t: Tile) {
  if (t.type === 'hyperlane') return 'Hyperlane'
  const parts = [t.faction ? `Home system: ${t.faction}` : '', ...t.planets.map((p) => p.name), ...t.worm.map((w) => `${w} wormhole`), ...t.anom.map((a) => a.replace('_', ' '))]
  return parts.filter(Boolean).join(' · ') || 'Empty space'
}

function card(t: Tile) {
  const plan = layout(t)
  const original = t.orig ? `<img loading="lazy" src="/originals/${t.id}.jpg" alt="">` : '<div class="none">No original image</div>'
  return `<div class="card" id="t${t.id}"><b>${t.id}</b><span>${esc(describe(t))}</span><div class="row"><div class="hexbox">${original}</div><div class="hexbox">${tileSVG(t, plan, false)}</div><div class="hexbox small">${tileSVG(t, plan, true)}</div></div><div class="cap"><div>Original art</div><div>Our drawing</div><div>At map size</div></div></div>`
}

export function library() {
  const sections = sets.map((set, i) => {
    const cards = tiles.filter((t) => t.set === set).map(card)
    return `<h2 id="s${i}">${esc(set)} (${cards.length})</h2><div class="grid">${cards.join('')}</div>`
  })
  const nav = sets.map((set, i) => `<a href="#s${i}">${esc(set)}</a>`).join('')
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Tile library</title><style>${style}</style></head><body><main><h1>Tile library</h1><p>Every tile, shown as the original art, as our own drawing, and as our drawing at the size of a tile on a full map.</p><nav>${nav}</nav>${sections.join('')}</main></body></html>`
}
