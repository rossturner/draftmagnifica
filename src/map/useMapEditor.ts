import { useCallback, useEffect, useState } from 'react'
import type { Chance } from '../../worker/draft/model.ts'
import { deal, type DealOptions, usualRedShare } from '../../worker/map/deal.ts'
import { type GameMap, spaceKey } from '../../worker/map/spaces.ts'
import { tileById } from '../../worker/map/tiles.ts'
import { usualWeights, weightNames } from '../../worker/map/value.ts'
import { chosenExpansions, optional, type Shared, tidyName, writeLink } from '../../worker/map/link.ts'

export type Options = Pick<DealOptions, 'pairs' | 'redShare' | 'minAlpha' | 'minBeta' | 'minLegendary' | 'maxLegendary'>
export type Working = Shared & { id: string; locked: string[]; options: Options }
export type Session = { now: Working; past: Working[] }

const KEY = 'map-in-progress'
const UNDO = 20
const chance: Chance = {
  int: (below) => Math.floor(Math.random() * below),
  id: () => crypto.randomUUID(),
}

export const working = (shared: Shared, id: string = crypto.randomUUID()): Working => ({
  ...shared,
  id,
  expansions: chosenExpansions(shared.expansions),
  locked: [],
  options: { pairs: true, redShare: usualRedShare(shared.map.spaces.filter((s) => s.kind === 'home').length), minAlpha: 2, minBeta: 2, minLegendary: 0, maxLegendary: null },
})

type Loose = Record<string, unknown>
const isRecord = (value: unknown): value is Loose => typeof value === 'object' && value !== null && !Array.isArray(value)
const everyOf = (value: unknown, test: (item: unknown) => boolean) => Array.isArray(value) && value.every(test)
const isTile = (id: unknown) => typeof id === 'string' && tileById.has(id)
const isTileMap = (value: unknown) => isRecord(value) && Object.values(value).every(isTile)
const isSpace = (value: unknown) =>
  isRecord(value) && typeof value.q === 'number' && typeof value.r === 'number' && (
    value.kind === 'rex' || value.kind === 'system' ||
    (value.kind === 'home' && typeof value.seat === 'number') ||
    (value.kind === 'lane' && isTile(value.tile) && typeof value.turn === 'number'))

function isWorking(value: unknown): value is Working {
  if (!isRecord(value) || !isRecord(value.map) || !isRecord(value.options) || !isRecord(value.weights)) return false
  const { map, options, weights } = value
  return (
    typeof value.id === 'string' &&
    (value.name === undefined || typeof value.name === 'string') &&
    Array.isArray(map.spaces) && map.spaces.length > 0 && map.spaces.every(isSpace) && isTileMap(map.tiles) && isTileMap(map.homes) &&
    everyOf(value.expansions, (e) => optional.some((o) => o === e)) &&
    weightNames.every((name) => typeof weights[name] === 'number') &&
    everyOf(value.locked, (key) => typeof key === 'string') &&
    typeof options.pairs === 'boolean' && [options.redShare, options.minAlpha, options.minBeta, options.minLegendary].every((n) => typeof n === 'number') && (options.maxLegendary === null || typeof options.maxLegendary === 'number')
  )
}

const withEveryWeight = (value: unknown) =>
  isRecord(value) && isRecord(value.weights) && weightNames.some((name) => !(name in (value.weights as Loose))) ? { ...value, weights: usualWeights } : value

const withId = (value: unknown) => (isRecord(value) && value.id === undefined ? { ...value, id: crypto.randomUUID() } : value)
const upToDate = (value: unknown) => withId(withEveryWeight(value))

export function remembered(): Session | null {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (!isRecord(stored) || !Array.isArray(stored.past)) return null
    const session = { now: upToDate(stored.now), past: stored.past.map(upToDate) }
    if (!isWorking(session.now) || !everyOf(session.past, isWorking)) return null
    return writeLink(session.now) ? (session as Session) : null
  } catch {
    return null
  }
}

function remember({ now, past }: Session) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ now, past }))
  } catch {
    return
  }
}

const hasWork = ({ map }: Working) => Object.keys(map.tiles).length > 0 || Object.keys(map.homes).length > 0

export function beforeNew(kept: Session | null, now: Working): Session {
  const behind = kept?.past ?? []
  const worth = kept && hasWork(kept.now) && writeLink(kept.now) !== writeLink(now)
  return { now, past: (worth ? [...behind, kept.now] : behind).slice(-UNDO) }
}

const isSystem = (map: GameMap, key: string) => map.spaces.some((s) => spaceKey(s) === key && s.kind === 'system')

export function useMapEditor(start: () => Session, editing: boolean) {
  const [session, setSession] = useState(() => ({ ...start(), rev: 0 }))
  useEffect(() => {
    if (editing) remember(session)
  }, [session, editing])
  const change = useCallback((update: (now: Working) => Working) => {
    setSession((session) => {
      const next = update(session.now)
      return next === session.now ? session : { now: next, past: [...session.past, session.now].slice(-UNDO), rev: session.rev + 1 }
    })
  }, [])
  const amend = useCallback((update: (now: Working) => Working) => {
    setSession((session) => ({ ...session, now: update(session.now), rev: session.rev + 1 }))
  }, [])
  const setMap = (update: (map: GameMap, now: Working) => GameMap) => change((now) => ({ ...now, map: update(now.map, now) }))
  return {
    now: session.now,
    rev: session.rev,
    begin: () => {
      const kept = remembered()
      setSession((session) => ({ ...(kept && writeLink(kept.now) === writeLink(session.now) ? kept : beforeNew(kept, session.now)), rev: session.rev + 1 }))
    },
    canUndo: session.past.length > 0,
    change,
    amend,
    undo: () => setSession((session) => (session.past.length ? { now: session.past.at(-1)!, past: session.past.slice(0, -1), rev: session.rev + 1 } : session)),
    rename: (text: string) => change((now) => {
      const name = tidyName(text)
      return name === now.name ? now : { ...now, name }
    }),
    reshape: (update: (map: GameMap) => GameMap) => change((now) => {
      const map = update(now.map)
      if (map === now.map) return now
      const [before, after] = [now.map, map].map((m) => usualRedShare(m.spaces.filter((s) => s.kind === 'home').length))
      return { ...now, map, locked: now.locked.filter((key) => map.tiles[key]), options: now.options.redShare === before ? { ...now.options, redShare: after! } : now.options }
    }),
    place: (key: string, tile: string) => setMap((map) => ({ ...map, tiles: { ...map.tiles, [key]: tile } })),
    remove: (key: string) => change((now) => ({ ...now, locked: now.locked.filter((k) => k !== key), map: { ...now.map, tiles: without(now.map.tiles, key) } })),
    swap: (a: string, b: string) => change((now) => {
      const { map } = now
      if (a === b || !isSystem(map, a) || !isSystem(map, b)) return now
      const tiles = without(without(map.tiles, a), b)
      if (map.tiles[b]) tiles[a] = map.tiles[b]
      if (map.tiles[a]) tiles[b] = map.tiles[a]
      const moved = (key: string) => (key === a ? b : key === b ? a : key)
      return { ...now, locked: now.locked.map(moved), map: { ...map, tiles } }
    }),
    lock: (key: string) => change((now) => (now.map.tiles[key] ? { ...now, locked: now.locked.includes(key) ? now.locked.filter((k) => k !== key) : [...now.locked, key] } : now)),
    clear: () => change((now) => {
      const kept = Object.fromEntries(Object.entries(now.map.tiles).filter(([key]) => now.locked.includes(key)))
      return sameTiles(kept, now.map.tiles) ? now : { ...now, map: { ...now.map, tiles: kept } }
    }),
    seatFaction: (seat: number, tile: string | null) => change((now) => {
      const homes = { ...now.map.homes }
      if (tile && Object.entries(homes).some(([other, id]) => id === tile && Number(other) !== seat)) return now
      if (tile) homes[seat] = tile
      else delete homes[seat]
      return { ...now, map: { ...now.map, homes } }
    }),
    deal: (keep: 'placed' | 'locked') => {
      const { map, locked, expansions, options } = session.now
      const dealt = deal(map, new Set(keep === 'placed' ? Object.keys(map.tiles) : locked), { ...options, expansions }, chance)
      change((now) => (sameTiles(dealt.map.tiles, now.map.tiles) ? now : { ...now, map: dealt.map }))
      return dealt.short
    },
  }
}

const sameTiles = (a: Record<string, string>, b: Record<string, string>) => Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([key, id]) => b[key] === id)

function without(tiles: Record<string, string>, key: string) {
  const rest = { ...tiles }
  delete rest[key]
  return rest
}
