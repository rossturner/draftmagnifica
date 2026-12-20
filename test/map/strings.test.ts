import { expect, it } from 'vitest'
import { boardBySlug } from '../../worker/map/boards.ts'
import { spaceKey } from '../../worker/map/spaces.ts'
import { neighbours } from '../../worker/map/moves.ts'
import { exportMap, expansionsOf, needsSource, numberTables, readMap } from '../../worker/map/strings.ts'
import { tileById } from '../../worker/map/tiles.ts'

const drafted = '85A3 45 63 85 75 102 80 87A3 26 29 73 87A2 110 87 97 113 48 87A5 85A3 84 104 118 116 68 4203 77 84A2 85 84 61 15 78 105 4227 4262 84A2'

it('reads a finished draft with turned hyperlanes and faction homes', () => {
  const read = readMap(drafted)!
  expect(read.unread).toEqual([])
  expect(read.buildable).toBe(true)
  expect(read.map.homes).toEqual({ 0: '94', 1: '4203', 2: '15', 3: '4227' })
  expect(read.map.tiles['1,-1']).toBe('45')
  expect(read.map.spaces.filter((s) => s.kind === 'lane').length).toBe(12)
})

it('asks where a string is from only when its numbers differ between tools', () => {
  expect(needsSource(drafted)).toBe(true)
  expect(needsSource('45 63 4203 4262')).toBe(false)
  expect(readMap(drafted, 'milty')!.map.homes[3]).toBe('4224')
})

it('reads the numbers of AsyncTI4 and the tabletop mod', () => {
  expect(readMap('45 63 26 75 102 d24')!.map.homes).toEqual({ 0: '4220' })
  expect(readMap('45 63 26 75 102 3202')!.map.homes).toEqual({ 0: '4222' })
  expect(readMap('45 63 26 75 102 d100')!.map.tiles['-1,0']).toBe('4253')
})

it('reads an unturned A side written without its letter, and turns in degrees or steps', () => {
  const lanes = (text: string) => readMap(text)!.map.spaces.flatMap((s) => (s.kind === 'lane' ? [`${s.tile}${s.turn}`] : []))
  expect(lanes('83 84A2 85A120 86B:300 45 63')).toEqual(['83A0', '84A2', '85A2', '86B5'])
})

it('keeps seats that a string gives and numbers the rest clockwise', () => {
  const seats = (text: string) => Object.fromEntries(readMap(text)!.map.spaces.flatMap((s) => (s.kind === 'home' ? [[spaceKey(s), s.seat]] : [])))
  expect(seats('H1,_,_,H0,_,_')).toEqual({ '0,-1': 1, '0,1': 0 })
  expect(seats('0 45 63 0 26 75')).toEqual({ '0,-1': 0, '0,1': 1 })
  expect(seats('H1,_,_,H1,_,_')).toEqual({ '0,-1': 0, '0,1': 1 })
})

it('names what it cannot read and leaves those spaces empty', () => {
  const read = readMap('45 9999 45 -1 hello 63')!
  expect(read.unread).toEqual(['9999', '45', 'hello'])
  expect(read.map.tiles).toEqual({ '0,-1': '45', '-1,0': '63' })
  expect(read.map.spaces.some((s) => spaceKey(s) === '0,1')).toBe(false)
})

it('refuses text that is not a map string', () => {
  for (const text of ['', 'hello', '45 63', Array(400).fill('45').join(' ')]) expect(readMap(text), text.slice(0, 10)).toBeNull()
})

it('notices the legendary Mecatol Rex', () => {
  expect(readMap('{112} 45 63 26 75 102 80')!.legendaryRex).toBe(true)
  expect(readMap('45 63 26 75 102 80')!.legendaryRex).toBe(false)
})

it('gives back the same map in the form it was read', () => {
  const same = (text: string, form: 'lab' | 'tabletop' | 'async') => {
    const { map, legendaryRex } = readMap(text)!
    expect(exportMap(map, form, legendaryRex)).toEqual({ text })
  }
  same('45,_,83A:120,H0,X,63', 'lab')
  same('{112} 45 63 83A2 0 -1 3204', 'tabletop')
  same('45 63 83A120 0 -1 d24', 'async')
})

it('says why a form cannot be made', () => {
  const board = (slug: string) => ({ spaces: boardBySlug.get(slug)!.spaces, tiles: {}, homes: {} })
  expect(exportMap(board('6-standard'), 'tabletop', false)).toEqual({ blocked: 'empty' })
  for (const slug of ['6-standard', '9-six-each']) {
    const exported = exportMap(board(slug), 'lab', false)
    expect(exported, slug).toHaveProperty('text')
    const sorted = (near: ReadonlyMap<string, readonly string[]>) => new Map([...near].map(([key, list]) => [key, [...list].sort()]))
    expect(sorted(neighbours(readMap((exported as { text: string }).text)!.map.spaces)), slug).toEqual(sorted(neighbours(boardBySlug.get(slug)!.spaces)))
  }
  expect(exportMap(readMap('119B,_,_,_,_,_')!.map, 'lab', false)).toEqual({ blocked: 'lanes' })
})

it('reads a string pasted with line breaks, commas and spare spaces', () => {
  expect(readMap('  45, 63\n26  75,102\r\n80 \n')!.map.tiles).toEqual(readMap('45 63 26 75 102 80')!.map.tiles)
})

it('reads the milty numbers 4224 to 4226 as empty systems, because they are not homes there', () => {
  const read = readMap('4224 4225 4226 4227 X X', 'milty')!
  expect(read.unread).toEqual(['4224', '4225', '4226'])
  expect(read.map.spaces.filter((s) => s.kind === 'system').map(spaceKey)).toEqual(['0,-1', '1,-1', '1,0'])
  expect(read.map.homes).toEqual({ 0: '4224' })
  expect(needsSource('4224')).toBe(true)
  expect(needsSource('4223')).toBe(false)
})

it('reads only well formed hyperlanes and leaves the rest as empty systems', () => {
  for (const token of ['831', '8312', '850', '1199', '84A7', '84A45']) {
    const read = readMap(`45 ${token} 63 X X X`)!
    expect(read.unread, token).toEqual([token])
    expect(read.map.spaces.some((s) => s.kind === 'lane'), token).toBe(false)
  }
})

it('leaves a second home of the same faction as an empty home', () => {
  const read = readMap('17 51 94 118 X X')!
  expect(read.unread).toEqual(['51', '118'])
  expect(read.map.homes).toEqual({ 0: '17', 2: '94' })
  expect(read.map.spaces.filter((s) => s.kind === 'home').length).toBe(4)
})

it('seats homes in the order of the numbers a string gives when they all differ', () => {
  const seats = (text: string) => Object.fromEntries(readMap(text)!.map.spaces.flatMap((s) => (s.kind === 'home' ? [[spaceKey(s), s.seat]] : [])))
  expect(seats('H3,_,_,H5,_,_')).toEqual({ '0,-1': 0, '0,1': 1 })
  expect(seats('H5,_,_,H3,_,_')).toEqual({ '0,-1': 1, '0,1': 0 })
})

it('leaves Mallice out of a string as an unread empty system', () => {
  const read = readMap('45 82 63 X X X')!
  expect(read.unread).toEqual(['82'])
  expect(read.map.tiles).toEqual({ '0,-1': '45', '1,0': '63' })
})

it('leaves a tile that the rules place out of a string as an unread empty system', () => {
  const read = readMap('45 81 63 X X X')!
  expect(read.unread).toEqual(['81'])
  expect(read.map.tiles).toEqual({ '0,-1': '45', '1,0': '63' })
})

it('refuses a string with no spaces in it', () => {
  expect(readMap('X X X X X X')).toBeNull()
  expect(readMap('-1 -1 -1 -1 -1 -1')).toBeNull()
})

it('lists the expansions a map uses apart from the base game', () => {
  const map = { spaces: [], tiles: { '0,-1': '45', '1,-1': '82' }, homes: { 0: '4200', 1: '94' } }
  expect(expansionsOf(map).sort()).toEqual(['ds', 'pok', 'te'])
})

it('gives each number table one target per tile and only known tiles', () => {
  for (const [name, table] of Object.entries(numberTables)) {
    const targets = Object.values(table)
    expect(new Set(targets).size, name).toBe(targets.length)
    for (const target of targets) expect(tileById.has(target), `${name} ${target}`).toBe(true)
  }
})
