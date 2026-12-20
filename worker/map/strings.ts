import { type GameMap, ringOf, ringOrder, sameLanes, seatHomes, type Space, spaceKey, fitPrintedLanes } from './spaces.ts'
import { type Expansion, homeOf, placedByRule, tileById } from './tiles.ts'

export type Source = 'lab' | 'milty'
export type ReadMap = { map: GameMap; unread: string[]; buildable: boolean; legendaryRex: boolean }

const ASYNC: Record<string, string> = {
  d01: '4200', d02: '4232', d03: '4233', d04: '4228', d05: '4229', d06: '4230', d07: '4227', d08: '4231', d09: '4225', d10: '4226',
  d11: '4224', d12: '4216', d13: '4222', d14: '4223', d15: '4221', d16: '4218', d17: '4214', d18: '4217', d19: '4215', d20: '4212',
  d21: '4207', d22: '4205', d23: '4219', d24: '4220', d25: '4211', d26: '4213', d27: '4204', d28: '4209', d29: '4210', d30: '4203',
  d31: '4208', d32: '4206', d33: '4201', d34: '4202', d100: '4253', d101: '4254', d102: '4255', d103: '4256', d104: '4269', d105: '4265',
  d106: '4257', d107: '4258', d108: '4259', d109: '4260', d110: '4261', d111: '4262', d112: '4263', d113: '4264', d114: '4266',
  d115: '4267', d116: '4268', d117: '4270', d118: '4271', d119: '4272', d120: '4273', d121: '4274', d122: '4275', d123: '4276',
}
const MILTY: Record<string, string> = {
  '4227': '4224', '4228': '4225', '4229': '4226', '4230': '4227', '4231': '4228', '4232': '4229', '4233': '4230', '4234': '4231', '4235': '4232', '4236': '4233',
}
const TABLETOP: Record<string, string> = {
  '3201': '4200', '3202': '4222', '3203': '4223', '3204': '4220', '3205': '4212', '3206': '4213', '3207': '4214', '3208': '4215', '3209': '4204',
  '3210': '4205', '3211': '4206', '3212': '4207', '3213': '4203', '3214': '4208', '3215': '4216', '3216': '4209', '3217': '4217', '3218': '4210',
  '3219': '4218', '3220': '4211', '3221': '4219', '3222': '4201', '3223': '4202', '3224': '4221', '3226': '4232', '3227': '4227', '3228': '4228',
  '3229': '4225', '3230': '4229', '3231': '4226', '3232': '4224', '3233': '4230', '3234': '4231', '3235': '4233',
}
const tokensOf = (text: string) => text.trim().split(/[\s,]+/).filter(Boolean)
export const numberTables = { async: ASYNC, milty: MILTY, tabletop: TABLETOP }
const LANE = /^(8[3-9]|9[01]|119|12[0-4])(?:([AB])(?::?(\d+))?)?$/
const TURNS: Record<number, number> = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 60: 1, 120: 2, 180: 3, 240: 4, 300: 5 }
const MILTY_EMPTY = ['4224', '4225', '4226']

export function readMap(text: string, source: Source = 'lab'): ReadMap | null {
  const tokens = tokensOf(text)
  const centre = tokens[0]?.match(/^\{(\w+)\}$/)
  if (centre) tokens.shift()
  if (tokens.length < 6 || tokens.length > 3 * 9 * 10) return null
  if (!tokens.some((token) => token !== 'X' && token !== '-1')) return null
  const rings = Math.ceil((Math.sqrt(1 + (4 * tokens.length) / 3) - 1) / 2)
  const order = ringOrder(rings)
  const spaces: Space[] = [{ q: 0, r: 0, kind: 'rex' }]
  const tiles: Record<string, string> = {}
  const factions: Record<string, string> = {}
  const seats: Record<string, number> = {}
  const unread: string[] = []
  tokens.forEach((token, i) => {
    const at = order[i]!
    const key = spaceKey(at)
    if (token === 'X' || token === '-1') return
    if (token === '_') return void spaces.push({ ...at, kind: 'system' })
    if (token === '0') return void spaces.push({ ...at, kind: 'home', seat: 0 })
    const seat = token.match(/^H(\d+)$/)
    if (seat) {
      spaces.push({ ...at, kind: 'home', seat: 0 })
      seats[key] = Number(seat[1])
      return
    }
    const lane = token.match(LANE)
    const turn = lane ? (lane[3] === undefined ? 0 : TURNS[Number(lane[3])]) : undefined
    if (lane && turn !== undefined) {
      spaces.push({ ...at, kind: 'lane', tile: lane[1]! + (lane[2] || 'A'), turn })
      return
    }
    const number = ASYNC[token.toLowerCase()] ?? TABLETOP[token] ?? (source === 'milty' ? MILTY[token] : undefined) ?? token
    const tile = source === 'milty' && MILTY_EMPTY.includes(token) ? undefined : tileById.get(homeOf(number))
    if (tile?.faction) {
      spaces.push({ ...at, kind: 'home', seat: 0 })
      if (Object.values(factions).includes(tile.id)) unread.push(token)
      else factions[key] = tile.id
    } else if (tile && !placedByRule.includes(tile.id)) {
      spaces.push({ ...at, kind: 'system' })
      if (Object.values(tiles).includes(tile.id)) unread.push(token)
      else tiles[key] = tile.id
    } else {
      spaces.push({ ...at, kind: 'system' })
      unread.push(token)
    }
  })
  const homes = spaces.filter((s) => s.kind === 'home').map(spaceKey)
  const given = homes.map((key) => seats[key])
  const named = homes.length > 0 && given.every((s) => s !== undefined) && new Set(given).size === homes.length
  const ranked = given.filter((s): s is number => s !== undefined).sort((a, b) => a - b)
  const seated = named ? spaces.map((s) => (s.kind === 'home' ? { ...s, seat: ranked.indexOf(seats[spaceKey(s)]!) } : s)) : seatHomes(spaces)
  const { spaces: built, buildable } = fitPrintedLanes(seated)
  const byHome: Record<number, string> = {}
  for (const s of built) if (s.kind === 'home' && factions[spaceKey(s)]) byHome[s.seat] = factions[spaceKey(s)]!
  return { map: { spaces: built, tiles, homes: byHome }, unread, buildable, legendaryRex: centre?.[1] === '112' }
}

export function writeMap({ spaces, tiles }: Pick<GameMap, 'spaces' | 'tiles'>, lane: (tile: string, turn: number) => string = (tile, turn) => (turn ? `${tile}:${turn * 60}` : tile)): string {
  const at = new Map(spaces.map((s) => [spaceKey(s), s]))
  return ringOrder(Math.max(...spaces.map(ringOf)))
    .map((position) => {
      const space = at.get(spaceKey(position))
      if (!space) return 'X'
      if (space.kind === 'home') return `H${space.seat}`
      if (space.kind === 'lane') return lane(space.tile, space.turn)
      return tiles[spaceKey(space)] ?? '_'
    })
    .join(',')
}

export type Form = 'lab' | 'tabletop' | 'async'

const flip = (table: Record<string, string>) => Object.fromEntries(Object.entries(table).map(([theirs, ours]) => [ours, theirs]))
const TO_ASYNC = flip(ASYNC)
const TO_TABLETOP = flip(TABLETOP)

export const needsSource = (text: string) => tokensOf(text).some((token) => /^42(2[4-9]|3[0-6])$/.test(token))

export function exportMap(map: GameMap, form: Form, legendaryRex: boolean): { text: string } | { blocked: 'empty' | 'lanes' } {
  if (form === 'lab') {
    const spaces = map.spaces.map((s) => {
      if (s.kind !== 'lane' || tileById.get(s.tile)!.expansion === 'pok') return s
      const same = sameLanes(s.tile, s.turn).find((o) => tileById.get(o.tile)!.expansion === 'pok')
      return same ? { ...s, ...same } : null
    })
    return spaces.includes(null) ? { blocked: 'lanes' } : { text: writeMap({ ...map, spaces: spaces as Space[] }) }
  }
  if (map.spaces.some((s) => s.kind === 'system' && !map.tiles[spaceKey(s)])) return { blocked: 'empty' }
  const names = form === 'async' ? TO_ASYNC : TO_TABLETOP
  const named = (tile: string) => names[tile] ?? tile
  const at = new Map(map.spaces.map((s) => [spaceKey(s), s]))
  const words = ringOrder(Math.max(...map.spaces.map(ringOf))).map((position) => {
    const space = at.get(spaceKey(position))
    if (!space) return '-1'
    if (space.kind === 'home') return map.homes[space.seat] ? named(map.homes[space.seat]!) : '0'
    if (space.kind === 'lane') return `${space.tile}${form === 'async' ? space.turn * 60 : space.turn}`
    return named(map.tiles[spaceKey(space)]!)
  })
  return { text: [...(legendaryRex ? ['{112}'] : []), ...words].join(' ') }
}

export function expansionsOf(map: GameMap): Expansion[] {
  const used = [...Object.values(map.tiles), ...Object.values(map.homes), ...map.spaces.flatMap((s) => (s.kind === 'lane' ? [s.tile] : []))]
  return [...new Set(used.map((id) => tileById.get(id)!.expansion))].filter((e) => e !== 'base')
}
