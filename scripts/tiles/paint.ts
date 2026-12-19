import { clamp, fbm, hash, mixc, rampE, rgb, rng, scale, smooth, type RGB } from './noise.ts'

export type Raster = { w: number; h: number; data: Uint8ClampedArray }
export type Surface = { r: number; name?: string; pc: string[]; gi: string; cols: string[] }
const KIND_NAMES: Record<string, string> = { O: 'ocean', D: 'desert', B: 'barren', I: 'ice', L: 'lava', G: 'gas', C: 'city', J: 'jungle', S: 'storm' }
export const KIND: Record<string, string> = Object.fromEntries("Jord:O|Moll Primus:D|Darien:D|Muaat:L|Nestphar:J|[0.0.0]:C|Winnu:D|Mordai II:L|Maaluuk:D|Druaa:O|Arc Prime:B|Wren Terra:J|Lisis II:B|Ragh:B|Nar:I|Jol:O|Tren'lak:D|Quinarra:D|Archon Ren:J|Archon Tau:B|Retillion:J|Shalloq:O|Arretze:D|Hercant:D|Kamdorn:D|Mecatol Rex:C|Wellon:D|Vefut II:J|Thibah:D|Tar'mann:J|Saudor:J|Mehar Xull:D|Quann:J|Lodor:O|New Albion:O|Starpoint:O|Tequ'ran:D|Torkan:D|Qucen'n:J|Rarron:D|Mellon:O|Zohbat:J|Lazar:I|Sakulag:J|Dal Bootha:O|Xxehan:J|Corneeq:O|Resculon:D|Centauri:S|Gral:O|Bereg:I|Lirta IV:J|Arnor:J|Lor:D|Arinam:S|Meer:L|Abyz:J|Fria:I|Creuss:S|Ixth:B|Arcturus:O|Acheron:L|Elysium:O|The Dark:B|Naazir:J|Rokha:J|Valk:D|Avar:D|Ylir:D|Archon Vail:G|Perimeter:J|Ang:B|Sem-Lore:B|Vorhal:S|Atlas:G|Primor:O|Hope's End:L|Cormund:L|Everra:B|Accoen:B|Jeol Ir:L|Kraag:B|Siig:I|Ba'Kal:D|Alio Prima:J|Lisis:J|Velnor:B|Cealdri:D|Xanhact:D|Vega Major:O|Vega Minor:O|Loki:S|Abaddon:O|Ashtroth:B|Rigel I:O|Rigel II:O|Rigel III:B|Mallice:B|Ordinian:B|Mez Lo Orz Fei Zsha:J|Rep Lo Orz Oet:D|Ikatena:O|Cronos:G|Tallin:L|Faunus:O|Garbozia:B|Emelpar:G|Tempesta:S|Olergodt:B|Andeara:S|Vira-Pics III:G|Lesab:D|New Terra:B|Tinnes:B|Cresius:B|Lazul Rex:B|Tiamat:B|Hercalor:D|Kostboth:L|Capha:O|Bellatrix:G|El'Nath:S|Horizon:O|Luthien VI:G|Tarana:S|Industrex:S|Lemox:O|Ahk Creuxx:L|Rhune:J|Bohl-Dhur:B|Susuros:B|Cymiae:J|Axis:J|Sanctuary:D|Shi-Halaum:J|Discordia:I|Prind:J|Vaylar:S|Abyssus:B|Ellas:L|Drah:O|Trykk:O|Vadarian:I|Norvus:O|Blaheo:L|Empero:B|Chrion:O|Demis:B|Gen:D|Zelian:B|Delmor:O|Kyd:O|Louk:O|Auldane:D|Aldra:B|Beata:O|Ogdun:B|Brthkul:J|Poh:B|Orad:O|Kroll:D|Idyn:I|Cyrra:O|Pax:B|Kyr:B|Vess:I|Last Stop:D|Avicenna:O|Benc:I|Hau:O|Zarr:B|Nokk:B|Aysis' Rest:O|Solitude:O|Alesna:C|Azle:D|Arche:O|Gghurn Theta:O|Kjalengard:I|Hulgade:I|Edyn:C|Ekko:B|Okke:B|Silence:O|Echo:G|Tarrock:L|Prism:O|Troac:L|Etir V:D|Vioss:O|Fakrenn:D|San-Vit:O|Lodran:S|Dorvok:O|Derbrae:J|Rysaa:G|Moln:G|Salin:G|Gwiyun:S|Inan:D|Swog:D|Detic:O|Lliot:D|Qaak:O|Larred:C|Nairb:O|Mandle:O|Sierpen:O|Regnem:D|Domna:G".split('|').map((s) => { const i = s.lastIndexOf(':'); return [s.slice(0, i), KIND_NAMES[s.slice(i + 1)]] }))
function roles(p: Surface) {
  const pc = p.pc.map(rgb), cnt = new Array(6).fill(0)
  for (const ch of p.gi) cnt[+ch]++
  const body = pc.filter((c) => Math.min(...c) <= 180), white = pc.filter((c) => Math.min(...c) > 180)
  const blue = (c: RGB) => (c[1] + c[2]) / 2 - c[0], warm = (c: RGB) => c[0] - c[2] + (c[0] + c[1]) / 4
  const sea = body.length ? body.reduce((a, c) => (blue(c) > blue(a) ? c : a)) : pc[0], land = body.filter((c) => c !== sea)
  return { pc, body: body.length > 1 ? body : pc, sea, land: land.length ? land : pc.slice(1), white: white[0] || [236, 240, 246], hot: pc.reduce((a, c) => (warm(c) > warm(a) ? c : a)), seaFrac: cnt[pc.indexOf(sea)] / p.gi.length }
}
export const AIR: Record<string, number> = { mecatol: 0.55, ocean: 0.75, jungle: 0.7, storm: 0.75, ice: 0.7, gas: 0.6, desert: 0.45, barren: 0.14, lava: 0.2, city: 0.3, sun: 0 }
export function paintPlanet(p: Surface, seed: number, kind: string): Raster {
  const S = kind === 'mecatol' ? 560 : Math.min(340, Math.round(p.r * 5.6))
  const W = S, H = S, d = new Uint8ClampedArray(S * S * 4), L = [-0.47, -0.55, 0.69]
  const sun = kind === 'sun', pc = sun ? p.cols.map(rgb) : p.pc.map(rgb), R = sun ? { pc, body: pc, sea: pc[0], land: pc, white: [255, 243, 176], hot: pc[0], seaFrac: 0 } : roles(p)
  const rot = (u: number, v: number, z: number) => { const X = u * 0.88 + z * 0.48, Z = z * 0.88 - u * 0.48; return [X, v * 0.94 - Z * 0.34, Z * 0.94 + v * 0.34] }
  const rnd = rng(seed * 31 + 7), craters = [], storms = []
  while (craters.length < 13) { const u = rnd() * 1.8 - 0.9, v = rnd() * 1.8 - 0.9; if (u * u + v * v < 0.8) craters.push([...rot(u, v, Math.sqrt(1 - u * u - v * v)), 0.07 + rnd() * rnd() * 0.22]) }
  while (storms.length < 2) { const u = rnd() * 1.2 - 0.6, v = rnd() * 1.2 - 0.6; storms.push([...rot(u, v, Math.sqrt(1 - u * u - v * v)), 0.1 + rnd() * 0.09]) }
  const C = rot(-0.3, 0.4, Math.sqrt(1 - 0.09 - 0.16)), tl = Math.hypot(C[2], C[0]), T1 = [C[2] / tl, 0, -C[0] / tl], T2 = [C[1] * T1[2] - C[2] * T1[1], C[2] * T1[0] - C[0] * T1[2], C[0] * T1[1] - C[1] * T1[0]]
  const atm = kind === 'mecatol' ? [128, 134, 146] : mixc(R.white, pc[pc.length - 1], 0.5), sea = kind === 'ocean' ? clamp(0.3 + R.seaFrac * 0.6, 0.38, 0.66) : 0
  const hubs = p.name === 'Prind' ? [[-0.25, 0.1], [0.55, -0.45], [0.6, 0.42]].map(([a, b]) => rot(a, b, Math.sqrt(1 - a * a - b * b))) : []
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const u = ((i + 0.5) / S) * 2 - 1, v = ((j + 0.5) / S) * 2 - 1, d2 = u * u + v * v
    if (d2 > 1) continue
    const z = Math.sqrt(1 - d2), [X, Y, Z] = rot(u, v, z)
    const wp = fbm(X * 2.1 + 5.2, Y * 2.1 + 1.3, Z * 2.1, seed + 50, 3) - 0.5, wq = fbm(X * 2.1 + 1.7, Y * 2.1 + 8.1, Z * 2.1, seed + 60, 3) - 0.5
    const diff = Math.max(0, u * L[0] + v * L[1] + z * L[2]), fine = fbm(X * 9 + wp * 3, Y * 9 + wq * 3, Z * 9, seed + 77, 4)
    const e = clamp((fbm(X * 2.2 + wp * 1.4, Y * 2.2 + wq * 1.4, Z * 2.2, seed, 6) - 0.5) * 3.4 + 0.5)
    const ridge = (f: number, s: number, pw: number) => Math.pow(1 - Math.abs(2 * fbm(X * f + wp, Y * f + wq, Z * f, seed + s, 4) - 1), pw)
    const clouds = (th: number) => smooth(th, th + 0.1, fbm(X * 1.6 + wq * 2.2 + 9, Y * 3.2 + wp, Z * 1.6, seed + 200, 5))
    let c, glow = 0, glowC = R.hot, shade = 0.13 + 1.05 * Math.pow(diff, 0.85)
    if (sun) { c = rampE(pc, clamp((fbm(X * 3.4 + wp * 2, Y * 3.4 + wp * 2, Z * 3.4, seed) - 0.5) * 3.6 + 0.5)); shade = 0.85 + 0.25 * z }
    else if (kind === 'ocean') {
      if (e < sea) c = mixc(scale(R.sea, 0.6), scale(R.sea, 1.2), smooth(sea - 0.3, sea, e))
      else c = scale(rampE(R.land, ((e - sea) / (1 - sea)) * 1.2), 0.8 + 0.4 * fine)
      c = mixc(c, R.white, Math.max(clouds(0.62) * 0.8, smooth(0.8, 0.92, Math.abs(Y) + (fine - 0.5) * 0.25)))
    } else if (kind === 'jungle') {
      c = scale(rampE(R.body, clamp(e * 0.65 + fbm(X * 4.5 + wq, Y * 4.5, Z * 4.5 + wp, seed + 31, 4) * 0.6 - 0.12)), 0.78 + 0.44 * fine)
      c = mixc(c, R.white, clouds(0.63) * 0.5)
    } else if (kind === 'desert') {
      c = scale(rampE(R.body, clamp(e * 0.55 + fbm(X * 1.2 + wp * 2, Y * 7 + wq * 1.5, Z * 1.2, seed + 41, 4) * 0.65 - 0.1)), 0.85 + 0.3 * fine)
      c = scale(c, 1 - 0.3 * ridge(4, 9, 7))
    } else if (kind === 'barren') {
      c = scale(rampE(R.body, clamp(e * 0.85 + 0.05)), 0.78 + 0.44 * fine)
      for (const [cx, cy, cz, cr] of craters) { const q = Math.hypot(X - cx, Y - cy, Z - cz) / cr; if (q < 1) c = scale(c, q < 0.72 ? 0.68 : 1 + 0.4 * smooth(0.72, 0.86, q) * (1 - smooth(0.9, 1, q))) }
    } else if (kind === 'ice') {
      c = scale(rampE(pc.slice(2), e), 0.9 + 0.2 * fine)
      c = mixc(c, scale(pc[1], 0.9), clamp(ridge(3.2, 9, 10) * 1.3))
      c = mixc(c, R.white, smooth(0.7, 0.9, Math.abs(Y) + (fine - 0.5) * 0.2) * 0.8)
    } else if (kind === 'lava') {
      c = scale(rampE(pc.slice(0, 3), e), 0.7 + 0.5 * fine)
      glow = clamp(ridge(3.4, 9, 11) * smooth(0.35, 0.6, fbm(X * 1.3, Y * 1.3, Z * 1.3, seed + 13, 3)) * 2.6)
      glowC = mixc(R.hot, [255, 235, 170], clamp(glow - 0.6))
      if (p.name === "Hope's End") { glow = clamp(smooth(0.47, 0.64, fbm(X * 2.4, Y * 2.4, Z * 2.4, seed + 13, 5)) * (0.5 + 0.7 * fine)) * 0.8; glowC = mixc([132, 20, 16], [226, 66, 34], clamp(fine * 1.3 - 0.2)) }
    } else if (kind === 'gas') {
      c = rampE(pc, clamp((fbm(X * 0.35 + wp * 0.5, Y * 5.2 + wp * 1.4, Z * 0.35, seed, 5) - 0.5) * 3.8 + 0.5))
      c = scale(c, 0.82 + 0.36 * fbm(X * 1.5 + wp, Y * 18 + wp * 4, Z * 1.5, seed + 78, 4))
      for (const [sx, sy, sz, sr] of storms) c = mixc(c, pc[4], 1 - smooth(0.6, 1, Math.hypot((X - sx) / 1.9, Y - sy, (Z - sz) / 1.9) / sr))
    } else if (kind === 'mecatol') {
      const plains = fbm(X * 1.1 + 3, Y * 1.1, Z * 1.1, seed + 11, 3), dust = fbm(X * 3.1 + wp * 1.6, Y * 3.1 + wq * 1.6, Z * 3.1, seed + 41, 5), rock = fbm(X * 6 + wp * 2, Y * 6 + wq * 2, Z * 6, seed + 5, 6)
      const grit = fbm(X * 22 + wq * 5, Y * 22 + wp * 5, Z * 22, seed + 6, 4), veins = Math.pow(1 - Math.abs(2 * fbm(X * 10 + wp * 4, Y * 13 + wq * 4, Z * 10, seed + 43, 5) - 1), 3)
      const tone = clamp((rock * 0.55 + dust * 0.35 + (plains - 0.5) * 0.9 - 0.5) * 2.2 + 0.47 + (grit - 0.5) * 0.16 + veins * 0.07), greys = [[22, 23, 26], [50, 51, 55], [82, 82, 84], [114, 112, 108], [144, 140, 132]]
      const gx = tone * 4, gi = Math.min(3, Math.floor(gx))
      c = mixc(greys[gi], greys[gi + 1], gx - gi)
      c = mixc(c, [160, 160, 162], smooth(0.6, 0.78, fbm(X * 1.7 + wq * 2.4 + 9, Y * 2 + wp * 2.4, Z * 1.7, seed + 200, 5)) * 0.12)
      { const side = Math.max(0, u * 0.86 - v * 0.1 + z * 0.5); shade += 1.05 * Math.pow(side, 1.8); c = mixc(c, [150, 158, 172], Math.pow(side, 3) * 0.3) }
      const dx = X - C[0], dy = Y - C[1], dz = Z - C[2], a0 = dx * T1[0] + dy * T1[1] + dz * T1[2], b0 = dx * T2[0] + dy * T2[1] + dz * T2[2], a = a0 + (fbm(a0 * 9 + 2, b0 * 9, 0.4, seed + 81, 3) - 0.5) * 0.07, b = b0 + (fbm(a0 * 9, b0 * 9 + 6, 0.7, seed + 83, 3) - 0.5) * 0.07, rc = Math.hypot(a, b), ang = Math.atan2(b, a)
      if (rc < 0.8) {
        const edge = 0.36 + 0.36 * (fbm(Math.cos(ang) * 1.9 + 4, Math.sin(ang) * 1.9 + 4, 0.3, seed + 70, 4) - 0.42), env = 1 - smooth(edge * 0.3, edge, rc)
        const gx = a / 0.021, gy = b / 0.021, street = Math.min(Math.abs(gx - Math.round(gx)), Math.abs(gy - Math.round(gy))) < 0.13
        const blockHash = hash(Math.floor(gx), Math.floor(gy), 5, seed), alive = fbm(a * 13 + 3, b * 13, 0.2, seed + 91, 4)
        const surv = smooth(0.56 - env * 0.2, 0.62 - env * 0.18, alive) * (fbm(a * 40, b * 40, 0.5, seed + 93, 2) > 0.42 ? 1 : 0.25)
        const lit = street ? 0.5 : blockHash > 0.66 ? blockHash * 0.85 : 0
        const stray = rc < edge * 1.5 && hash(Math.floor(gx * 2), Math.floor(gy * 2), 8, seed) > 0.988 ? 0.45 : 0
        const light = clamp((env * surv * lit + Math.exp(-((rc / 0.055) ** 2)) * surv * 0.5 + stray) * (0.55 + 0.7 * hash(i, j, 7, seed)))
        c = mixc(c, [20, 19, 20], Math.exp(-((rc / 0.36) ** 2)) * 0.6)
        c = mixc(c, [96, 52, 26], Math.exp(-((rc / 0.13) ** 2)) * 0.3)
        glow = clamp(light * 0.9 * (0.55 + 0.45 * (1 - diff))); glowC = mixc([236, 160, 72], [255, 228, 176], clamp(light * 1.4 - 0.5))
      }
    } else if (kind === 'city') {
      c = scale(rampE(pc.slice(0, 4), e), 0.75 + 0.4 * fine)
      const lit = (ridge(5, 9, 12) > 0.45 && hash(i >> 1, j >> 1, 0, seed) > 0.6) || (fbm(X * 3, Y * 3, Z * 3, seed + 3, 3) > 0.6 && hash(i >> 1, j >> 1, 1, seed) > 0.8)
      if (lit) { glow = 0.15 + 0.85 * (1 - smooth(0.1, 0.6, diff)); glowC = [246, 214, 120] }
    } else {
      const w1 = fbm(X * 1.4 + wp * 1.5, Y * 1.4 + wq * 1.5, Z * 1.4, seed + 21, 4) - 0.5
      c = scale(rampE(pc, clamp((fbm(X * 1.6 + w1 * 3.2, Y * 2.8 + w1 * 2.2, Z * 1.6 + wq * 2, seed, 6) - 0.5) * 3.8 + 0.5)), 0.85 + 0.3 * fine)
    }
    if (p.name === 'Axis') { const cr = Math.pow(1 - Math.abs(2 * fbm(X * 3.2 + wp * 2, Y * 3.2 + wq * 2, Z * 3.2, seed + 81, 4) - 1), 26), zone = smooth(0.4, 0.58, fbm(X * 1.5, Y * 1.5, Z * 1.5, seed + 83, 3)); glow = clamp(cr * 2.2) * zone * (0.3 + 0.7 * (1 - smooth(0.15, 0.7, diff))) * 0.95; glowC = [255, 118, 44] }
    if (p.name === 'Shi-Halaum') { const wsp = Math.pow(1 - Math.abs(2 * fbm(X * 4 + wp * 3, Y * 4 + wq * 3, Z * 4, seed + 85, 4) - 1), 16), zone = smooth(0.45, 0.6, fbm(X * 1.8, Y * 1.8, Z * 1.8, seed + 87, 3)); glow = clamp(wsp * 2.2) * zone * (1 - smooth(0.1, 0.5, diff)) * 0.9; glowC = [232, 92, 226] }
    if (p.name === 'Sanctuary') { const cap = smooth(0.8, 0.93, Math.abs(Y) + (fbm(X * 4, Y * 4, Z * 4, seed + 89, 3) - 0.5) * 0.3), cl = smooth(0.6, 0.74, fbm(X * 2.6 + wp * 3, Y * 4.2 + wq * 2, Z * 2.6, seed + 91, 5)); c = mixc(c, [244, 246, 248], clamp(cap * 0.95 + cl * 0.6)) }
    if (p.name === 'Prind') {
      let g = 0, hot = 0
      for (const h of hubs) { const ang = Math.acos(clamp(X * h[0] + Y * h[1] + Z * h[2], -1, 1)); if (ang < 0.42) { g = Math.max(g, Math.pow(0.5 + 0.5 * Math.cos(ang * 52), 5) * (1 - ang / 0.42)); hot = Math.max(hot, 1 - smooth(0, 0.07, ang)) } }
      const ln = Math.pow(1 - Math.abs(2 * fbm(X * 1.7, Y * 1.7, Z * 1.7, seed + 93, 2) - 1), 40)
      glow = clamp(Math.max(g * 0.9, ln * 0.7, hot)); glowC = mixc([236, 52, 30], [255, 186, 80], hot)
    }
    if (p.name === 'Brthkul') { const cr = Math.pow(1 - Math.abs(2 * fbm(X * 3.4 + wp * 2.5, Y * 3.4 + wq * 2.5, Z * 3.4, seed + 95, 4) - 1), 5), blot = smooth(0.4, 0.62, fbm(X * 2.2, Y * 2.2, Z * 2.2, seed + 97, 4)); glow = clamp(cr * 1.3 + blot * 0.5) * blot * (1 - smooth(0.03, 0.3, diff)) * smooth(-0.1, 0.5, u * 0.7 + v * 0.7); glowC = mixc([226, 58, 24], [255, 150, 60], cr) }
    if (p.name === 'Okke') { const cr = Math.pow(1 - Math.abs(2 * fbm(X * 3.6 + wp * 2.2, Y * 3.6 + wq * 2.2, Z * 3.6, seed + 101, 4) - 1), 24), zone = smooth(0.38, 0.56, fbm(X * 1.6, Y * 1.6, Z * 1.6, seed + 103, 3)), band = smooth(0.5, 0.66, fbm(X * 1.4 + wp * 2.5, Y * 5 + wq * 1.5 + 0.8, Z * 1.4, seed + 105, 5)) * (1 - smooth(0.12, 0.4, Math.abs(v + 0.18 - u * 0.15))); c = mixc(c, [214, 210, 206], band * 0.8); glow = clamp(cr * 2.4) * zone * (0.25 + 0.75 * (1 - smooth(0.12, 0.6, diff))) * (1 - band) * 0.95; glowC = [255, 104, 40] }
    if (p.name === 'Echo') {
      const Yt = Y - X * 0.3, t = v - u * 0.3
      let b = mixc([18, 20, 42], [30, 96, 178], smooth(0.4, 0.58, fbm(X * 1.5 + wp * 1.5, Yt * 1.5 + wq * 1.5, Z * 1.5, seed + 111, 4)) * (1 - smooth(0.2, 0.75, Math.abs(t - 0.08))))
      b = mixc(b, [158, 40, 150], smooth(0.46, 0.66, fbm(X * 1.4 + 5, Y * 1.4, Z * 1.4, seed + 113, 4)) * clamp(1 - smooth(-0.75, 0.15, u) + 0.6 * (1 - smooth(-0.85, -0.2, v))) * 0.85)
      const cn = fbm(X * 2.1 + wp * 3.2, Yt * 4.6 + wq * 2.2, Z * 2.1, seed + 115, 6), cloud = smooth(0.49, 0.57, cn) * (0.65 + 0.35 * fbm(X * 11, Y * 11, Z * 11, seed + 117, 3))
      const shadow = smooth(0.47, 0.57, fbm(X * 2.1 + wp * 3.2 - 0.07, Yt * 4.6 + wq * 2.2 - 0.1, Z * 2.1, seed + 115, 6)) * (1 - cloud)
      c = mixc(mixc(b, [8, 8, 18], shadow * 0.65), mixc([214, 170, 206], [244, 224, 232], smooth(0.58, 0.7, cn)), cloud * 0.92)
    }
    if (p.name === 'Rhune') { glow = smooth(0.5, 0.64, fbm(X * 2.6 + wp * 2.4, Y * 2.6 + wq * 2.4, Z * 2.6, seed + 77, 5)) * (0.35 + 0.65 * fbm(X * 9, Y * 9, Z * 9, seed + 79, 3)) * (1 - smooth(0.12, 0.6, diff)) * 0.95; glowC = [52, 206, 240] }
    const rim = Math.pow(1 - z, 2.4) * AIR[kind] * (0.25 + diff)
    let out = [c[0] * shade + atm[0] * rim, c[1] * shade + atm[1] * rim, c[2] * shade + atm[2] * rim]
    if (glow) out = mixc(out, glowC, glow)
    const k = (j * S + i) * 4
    d[k] = clamp(out[0], 0, 255); d[k + 1] = clamp(out[1], 0, 255); d[k + 2] = clamp(out[2], 0, 255); d[k + 3] = 255 * clamp(((1 - Math.sqrt(d2)) * S) / 2)
  }
  return { w: W, h: H, data: d }
}
export function paintSpace(seed: number): Raster {
  const W = 200, H = 174
  const d = new Uint8ClampedArray(W * H * 4)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = (i / W) * 3.2, y = (j / H) * 2.8, k = (j * W + i) * 4
    const wx = fbm(x + 3, y, 1, seed + 5, 3), wy = fbm(x, y + 7, 2, seed + 9, 3)
    const gas = fbm(x + wx * 1.6, y + wy * 1.6, 3, seed + 21, 5), dust = fbm(x * 2.2 + wy * 2, y * 2.2 + wx * 2, 4, seed + 33, 4)
    const a = smooth(0.48, 0.8, gas) * (0.55 + 0.45 * dust), c = mixc([44, 104, 214], [128, 206, 255], smooth(0.6, 0.85, gas) * dust)
    d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = a * 110
  }
  return { w: W, h: H, data: d }
}
export function paintNebula(seed: number, core: boolean): Raster {
  const W = 360, H = 312
  const d = new Uint8ClampedArray(W * H * 4)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = (i / W) * 4, y = (j / H) * 3.5, k = (j * W + i) * 4
    const rr = Math.hypot(i / W - 0.5, (j / H - 0.5) * 0.9) * 2
    let c: RGB, a: number
    {
      const w1 = fbm(x * 1.2 + 3, y * 1.2, 0.5, seed + 31, 3) - 0.5, w2 = fbm(x * 1.2, y * 1.2 + 7, 0.9, seed + 37, 3) - 0.5
      const qx = x + w1 * 0.55, qy = y + w2 * 0.55
      const dens = fbm(qx * 1.7, qy * 1.7, 0.2, seed, 6), puff = fbm(qx * 4.6 + 5, qy * 4.6, 0.6, seed + 5, 5), grain = fbm(x * 30, y * 30, 0.1, seed + 17, 2)
      const u = i / W - 0.5, v = (j / H - 0.5) * 0.9, re = Math.hypot((u - v) * 0.58, (u + v) * 0.78) * 2
      const ring = Math.exp(-(((re - 0.3) / 0.13) ** 2)), patch = fbm(qx * 1.1 + 30, qy * 1.1, 2.7, seed + 29, 3)
      const fil = Math.pow(1 - Math.abs(2 * fbm(qx * 3.4 + 3, qy * 3.4, 0.6, seed + 5, 5) - 1), 2), arm = Math.pow(0.5 + 0.5 * Math.cos(2 * (Math.atan2(u + v, u - v) - 2.3 * Math.log(re + 0.05)) + seed), 2.2) * smooth(0.3, 0.46, re) * (1 - smooth(0.9, 1.2, re)), shape = core ? Math.max(ring, (1 - smooth(0.3, 0.98, re)) * 0.6, arm * 0.95) : 1 - smooth(0.35, 1, rr)
      const body = clamp((dens * 0.55 + puff * 0.45 - 0.5 + (shape - 0.55) * (core ? 0.5 : 0.42)) * 2.7 + 0.08)
      a = Math.min(0.92, Math.pow(body, 1.3) * (0.45 + 0.85 * grain) * 1.25 * (core ? 1 - 0.55 * smooth(0.4, 0.56, re) * (1 - fil) : 1)) * (1 - smooth(0.78, 1.05, rr))
      const outerZ = smooth(0.48, 0.66, patch) * (core ? smooth(0.36, 0.52, re) : 1), tone = clamp(body * (0.45 + puff) * 1.15 * (1 - 0.25 * outerZ) - 0.05), outer = outerZ
      c = mixc(rampE([[232, 118, 140], [168, 214, 236], [244, 250, 252]], tone), rampE([[112, 104, 62], [178, 150, 100], [228, 126, 128], [228, 232, 224]], tone), outer)
      c = mixc(c, [236, 104, 136], smooth(0.5, 0.72, fbm(qx * 2.6 + 40, qy * 2.6, 2.2, seed + 41, 4)) * 0.55)
      c = mixc(c, [60, 104, 168], (1 - grain) * 0.3 * (1 - body))
      if (core) { const dc = Math.hypot(i / W - 0.5, (j / H - 0.51) * 0.9), g1 = Math.exp(-((dc / 0.12) ** 2)) * (0.6 + 0.6 * puff); c = mixc(c, [214, 62, 104], clamp(g1)); c = mixc(c, [255, 214, 222], Math.exp(-((dc / 0.03) ** 2)) * 0.8); a = Math.max(a, clamp(g1) * 0.9) }
    }
    d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255 * a
  }
  return { w: W, h: H, data: d }
}
function cell(x: number, y: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y); let f1 = 9, f2 = 9
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const d = Math.hypot(xi + a + hash(xi + a, yi + b, 0, s) - x, yi + b + hash(xi + a, yi + b, 1, s) - y); if (d < f1) { f2 = f1; f1 = d } else if (d < f2) f2 = d }
  return f2 - f1
}
export function paintScar(seed: number, arc: boolean): Raster {
  const W = 420, H = 364
  const d = new Uint8ClampedArray(W * H * 4), ca = Math.cos(-0.56), sa = Math.sin(-0.56)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const X = ((arc ? W - 1 - i : i) / W) * 200, Y = (j / H) * 173.2, k = (j * W + i) * 4, x = X / 50, y = Y / 50
    const w1 = fbm(x * 1.1 + 3, y * 1.1, 0.5, seed + 31, 3) - 0.5, w2 = fbm(x * 1.1, y * 1.1 + 7, 0.9, seed + 37, 3) - 0.5, Xw = X + w1 * 30, Yw = Y + w2 * 30
    const dist = -(Xw - 100) * sa + (Yw - 94) * ca, along = ((Xw - 100) * ca + (Yw - 94) * sa) / 200 + 0.5
    const half = 31 * (0.7 + 0.7 * fbm(along * 3.2, 0.3, 1.1, seed + 3, 3)), core = 1 - Math.abs(dist) / half, near = clamp(1 - Math.abs(dist) / (half * 2.8))
    const rag = fbm(x * 3.2, y * 3.2, 0.2, seed + 11, 4) - 0.5, fine = fbm(x * 11, y * 11, 0.7, seed + 17, 4) - 0.5, spat = fbm(x * 27, y * 27, 1.3, seed + 23, 3) - 0.5
    const river = Math.pow(1 - Math.abs(2 * fbm(x * 1.9 + w2 * 2 + 4, y * 1.9 + w1 * 2, 2.7, seed + 13, 4) - 1), 5)
    let black = smooth(0, 0.025, core * 1.15 + rag * 1.5 + fine * 1.4 + spat * 1.1 - river * 0.85 + 0.1)
    const off = dist + half * 1.75 + (fbm(along * 7, 2.2, 0.4, seed + 5, 3) - 0.5) * 7
    black = Math.max(black, (1 - smooth(0.25, 1.1, Math.abs(off))) * smooth(0.25, 0.45, fbm(along * 5, 6.1, 0.9, seed + 9, 3)) * 0.92)
    const neb = fbm(x * 0.9 + 20, y * 0.9, 2.2, seed + 41, 4), glow = fbm(x * 2.2 + 8, y * 2.2, 3.1, seed + 43, 4)
    let c = mixc([9, 34, 104], [26, 112, 214], clamp(near * 0.85 + neb * 0.6 - 0.25))
    c = mixc(c, [84, 190, 246], clamp(near * 1.5 - 0.7) * smooth(0.4, 0.7, glow) * 0.75)
    let a = clamp(0.2 + near * 0.8)
    const g = Math.hypot(X - 30, Y - 70) / 46
    c = mixc(c, [126, 62, 176], (1 - smooth(0.1, 1, g)) * 0.5 * (0.5 + neb)); c = mixc(c, [240, 160, 96], (1 - smooth(0, 0.22, g)) * 0.55); a = Math.max(a, (1 - smooth(0.2, 1, g)) * 0.9)
    const gaps = smooth(0.3, 0.46, fbm(x * 4 + 2, y * 4, 5, seed + 63, 3)), fineOn = smooth(0.46, 0.62, fbm(x * 1.6, y * 1.6, 4.4, seed + 61, 3))
    const crack = Math.max(1 - smooth(0.012, 0.055, cell(X / 13 + w1 * 0.8, Y / 13 + w2 * 0.8, seed + 51)), (1 - smooth(0.02, 0.09, cell(X / 5.2 + w2, Y / 5.2 + w1, seed + 57))) * fineOn * 0.8) * gaps * (0.5 + 0.5 * near)
    c = mixc(c, [226, 242, 255], crack * 0.92); a = Math.max(a, crack * 0.9)
    c = mixc(c, [0, 0, 0], black); c = mixc(c, [120, 190, 255], black * crack * 0.22); a = Math.max(a, black)
    if (hash(i, j, 3, seed + 71) > 0.9982) c = mixc(c, [235, 242, 255], black * (0.5 + 0.5 * hash(i, j, 4, seed)))
    d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255 * a
  }
  return { w: W, h: H, data: d }
}
export function paintSmoke(seed: number, px: number, py: number, pr: number, front = false): Raster {
  const W = 360, H = 312
  const d = new Uint8ClampedArray(W * H * 4)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const X = (i / W) * 200, Y = (j / H) * 173.2, k = (j * W + i) * 4, u = (X - px) / pr, v = (Y - py) / pr, x = X / 50, y = Y / 50
    const w1 = fbm(x * 1.3 + 3, y * 1.3, 0.5, seed + 31, 3) - 0.5, w2 = fbm(x * 1.3, y * 1.3 + 7, 0.9, seed + 37, 3) - 0.5
    const qx = x + w1 * 0.9 - v * 0.12, qy = y + w2 * 0.9 + u * 0.12
    const dens = fbm(qx * 1.7, qy * 1.7, 0.2, seed, 6), puff = fbm(qx * 4.4 + 5, qy * 4.4, 0.6, seed + 5, 5), edge = Math.pow(1 - Math.abs(2 * fbm(qx * 2.6 + 9, qy * 2.6, 1.4, seed + 13, 4) - 1), 2)
    const re = Math.hypot(u, v) + w1 * 0.3, th = Math.atan2(v, u), tex = (dens * 0.55 + puff * 0.45 - 0.5) * 1.1, inset = Math.min(86.6 - Math.abs(Y - 86.6), (100 - Math.abs(Y - 86.6) / 1.732 - Math.abs(X - 100)) * 0.866), keep = smooth(3, 20, inset) * (1 - smooth(1.3, 1.62, Math.hypot(u, v)))
    let dth = Math.abs(th + 1.95); if (dth > Math.PI) dth = 2 * Math.PI - dth
    const main = smooth(0.75, 1.45, dth), sweep = 1.1 + 0.08 * smooth(1.2, 3.1, dth)
    let band
    if (front) {
      const veil = smooth(-0.35, 0.75, u * 0.85 + v * 0.55) * (1 - smooth(0.95, 1.2, re)) * 0.62, cap = smooth(-0.3, -0.75, v) * (1 - smooth(0.9, 1.05, re)) * smooth(0.45, 0.62, puff) * 0.9
      band = Math.max(veil, cap, Math.exp(-(((re - 1.02) / 0.2) ** 2)) * main * 0.8)
    } else band = Math.exp(-(((re - sweep) / 0.24) ** 2)) * (0.3 + 0.7 * main)
    const a = clamp(band * 1.2 - 0.25 + tex * (front ? 0.6 : 1)) * (front ? 0.6 : 0.68) * keep
    const c = mixc(rampE([[64, 5, 8], [170, 14, 14], [224, 36, 20], [248, 92, 40]], clamp(puff * 1.3 - 0.3 + dens * 0.5)), [255, 170, 120], edge * a * 0.35)
    d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 245 * a
  }
  return { w: W, h: H, data: d }
}
export function paintDebris(seed: number, px: number, py: number, pr: number, front = false): Raster {
  const W = 360, H = 312
  const d = new Uint8ClampedArray(W * H * 4)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const X = (i / W) * 200, Y = (j / H) * 173.2, k = (j * W + i) * 4, u = (X - px) / pr, v = (Y - py) / pr, re = Math.hypot(u, v)
    const along = -u * 0.93 - v * 0.37, across = -u * 0.37 + v * 0.93
    const w = fbm(along * 0.9 + 3, across * 1.6, 0.5, seed + 31, 3) - 0.5, streak = fbm(along * 1.3 + w, across * 5.5 + w * 2, 0.2, seed, 5), puff = fbm(along * 3 + 5, across * 7, 0.6, seed + 5, 4), speck = smooth(0.7, 0.78, fbm(X * 1.5, Y * 1.5, 0.9, seed + 17, 2))
    const inset = Math.min(86.6 - Math.abs(Y - 86.6), (100 - Math.abs(Y - 86.6) / 1.732 - Math.abs(X - 100)) * 0.866), keep = smooth(3, 18, inset)
    const band = front ? smooth(-0.45, 0.55, along) * (1 - smooth(0.85, 1.12, re)) * 0.75 : smooth(0.35, 0.95, along) * (1 - smooth(1.25, 2.15, along)) * Math.exp(-((across / (0.42 + 0.16 * along)) ** 2))
    const a = clamp(band * 1.45 - 0.22 + (streak * 0.6 + puff * 0.4 - 0.5) * 1.5) * (front ? 0.7 : 0.85) * keep * smooth(0.03, 0.25, band)
    const hot = speck * clamp(band * 1.6 - 0.15) * 0.75
    const c = mixc(rampE([[60, 6, 8], [168, 18, 14], [226, 44, 22], [248, 108, 48]], clamp(puff * 1.3 - 0.3 + streak * 0.5)), [255, 132, 64], hot)
    d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255 * Math.max(a, hot * 0.9 * keep)
  }
  return { w: W, h: H, data: d }
}
export const FX: Record<string, typeof paintSmoke> = { "Hope's End": paintSmoke, Cormund: paintDebris }
export function paintCorona(seed: number): Raster {
  const S = 320
  const W = S, H = S, d = new Uint8ClampedArray(S * S * 4), rc = 0.44
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const dx = ((i + 0.5) / S) * 2 - 1, dy = ((j + 0.5) / S) * 2 - 1, rr = Math.hypot(dx, dy), k = (j * S + i) * 4
    if (rr < rc - 0.04) continue
    const t = Math.max(0, rr - rc), bend = (fbm(dx * 2.2, dy * 2.2, 0.4, seed + 2, 3) - 0.5) * 3 * t, a = Math.atan2(dy, dx) + bend, ca = Math.cos(a), sa = Math.sin(a)
    const len = 0.03 + 0.42 * Math.pow(fbm(ca * 2.2, sa * 2.2, 1.7, seed + 7, 4), 2)
    const ray = Math.pow(1 - Math.abs(2 * fbm(ca * 7, sa * 7, t * 2.2, seed, 4) - 1), 2), lick = fbm(ca * 20 + t * 9, sa * 20, t * 7, seed + 4, 3)
    const g = Math.exp(-t / len) * (0.3 + ray * 1.3) * (0.4 + 1.2 * lick) + Math.exp(-t * 26) * 0.8
    const c = rampE([[150, 20, 6], [232, 78, 14], [255, 168, 46], [255, 240, 184]], clamp(g * 0.8))
    d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255 * clamp(g * 1.2) * (1 - smooth(0.86, 1, rr))
  }
  return { w: W, h: H, data: d }
}
export function paintRift(seed: number): Raster {
  const S = 300
  const W = S, H = S, d = new Uint8ClampedArray(S * S * 4), rc = 1 / 3.2
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const dx = ((i + 0.5) / S) * 2 - 1, dy = ((j + 0.5) / S) * 2 - 1, rr = Math.hypot(dx, dy), k = (j * S + i) * 4
    if (rr < rc) { d[k + 3] = 255 * clamp((rc - rr) * S * 0.5 + 0.6); const e = smooth(rc * 0.93, rc, rr); d[k] = 200 * e; d[k + 1] = 235 * e; d[k + 2] = 255 * e; continue }
    const t = rr - rc, bend = (fbm(dx * 2.2, dy * 2.2, 0.4, seed + 2, 3) - 0.5) * 2.4 * t, a = Math.atan2(dy, dx) + bend, ca = Math.cos(a), sa = Math.sin(a)
    const len = 0.05 + 0.34 * Math.pow(fbm(ca * 2.6, sa * 2.6, 1.7, seed + 7, 4), 1.6)
    const ray = Math.pow(1 - Math.abs(2 * fbm(ca * 9, sa * 9, t * 1.6, seed, 4) - 1), 2.4), fine = fbm(ca * 26, sa * 26, t * 5, seed + 4, 3)
    const flare = Math.exp(-t / len) * (0.25 + ray * 1.5) * (0.55 + 0.9 * fine)
    const arcs = Math.pow(1 - Math.abs(2 * fbm(rr * 11, ca * 1.3, sa * 1.3, seed + 11, 4) - 1), 5) * smooth(0.02, 0.2, t) * 0.5 * fbm(ca * 3, sa * 3, 5, seed + 13, 3)
    const g = flare * 1.5 + Math.exp(-t * 22) * 1.4 + arcs
    const c = mixc([36, 110, 255], [240, 250, 255], clamp(flare * 1.1 + Math.exp(-t * 22)))
    d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255 * clamp(g) * (1 - smooth(0.78, 1, rr))
  }
  return { w: W, h: H, data: d }
}
export function paintRock(seed: number, px: number): Raster {
  const S = px
  const W = S, H = S, d = new Uint8ClampedArray(S * S * 4), R = rng(seed)
  const m = 8 + Math.floor(R() * 5), rot = R() * 6.283, asp = 0.6 + R() * 0.4, cr = Math.cos(rot), sr = Math.sin(rot)
  const planes = Array.from({ length: m }, (_, i) => { const a = ((i + R() * 0.8) / m) * 6.283; return [Math.cos(a), Math.sin(a), 0.5 + R() * 0.45] })
  // Nine draws the shapes were approved with; removing them reshapes every asteroid.
  for (let i = 0; i < 9; i++) R()
  const q = (u: number, v: number) => { const x = u * cr + v * sr, y = (-u * sr + v * cr) / asp; let b = 0; for (const p of planes) b += Math.exp(7 * ((x * p[0] + y * p[1]) / p[2])); return [Math.log(b) / 7 + 0.22 * (fbm(x * 2.2 + 5, y * 2.2, 0.7, seed + 3, 3) - 0.5), x, y] }
  const height = (u: number, v: number) => { const [b, x, y] = q(u, v); if (b >= 1) return 0; return Math.pow(1 - b, 0.75) * 0.85 + 0.38 * fbm(x * 2.1, y * 2.1, 0.3, seed, 3) + 0.12 * Math.abs(2 * fbm(x * 4.5 + 3, y * 4.5, 1.1, seed + 9, 2) - 1) }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const u = ((i + 0.5) / S) * 2 - 1, v = ((j + 0.5) / S) * 2 - 1, k = (j * S + i) * 4, b = q(u, v)[0]
    if (b >= 1) continue
    const e = 2.2 / S, lit = (height(u + e, v + e) - height(u - e, v - e)) / (2 * e)
    const c = mixc(mixc([8, 9, 12], [46, 49, 58], clamp(0.5 + lit * 0.6)), [160, 166, 180], Math.pow(clamp(lit * 0.6 - 0.12), 1.4))
    d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255 * clamp((1 - b) * S * 0.35)
  }
  return { w: W, h: H, data: d }
}
