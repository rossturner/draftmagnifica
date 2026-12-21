import { Box, IconButton, Stack } from '@mui/material'
import { type KeyboardEvent, type ReactNode, useEffect, useMemo, useRef } from 'react'
import { type At, type GameMap, spaceKey } from '../../worker/map/spaces.ts'
import type { Expansion } from '../../worker/map/tiles.ts'
import type { Listed } from '../../worker/map/value.ts'
import { copy } from '../copy.ts'
import { gold, wide } from '../theme.ts'
import { fitInHexagon } from './homeName.ts'
import { systemLabel } from './labels.ts'
import { asides, borderPaths, borders, colourOf, type Colouring, extent, hexPoints, type MapSeat, middle, type Point, seatEdge, tileFinder, wormColours, wormLines } from './scene.ts'
import { SystemTile } from './SystemTile.tsx'
import { useBoardView } from './useBoardView.ts'

const READABLE = 0.62
const flow = {
  '@keyframes flow': { to: { strokeDashoffset: -44 } },
  '@keyframes back': { to: { strokeDashoffset: 44 } },
  '& .flow, & .back': { strokeWidth: 9, strokeLinecap: 'round', strokeDasharray: '2 42', fill: 'none', animation: 'flow 1.1s linear infinite' },
  '& .back': { animationName: 'back' },
  '@media (prefers-reduced-motion: reduce)': { '& .flow, & .back': { display: 'none' } },
} as const

const none: readonly At[] = []
const SMALLEST = 8

export type BoardViewProps = {
  map: GameMap
  expansions: readonly Expansion[]
  bare?: boolean
  shaping?: boolean
  positions?: readonly At[]
  colouring?: Colouring
  selected?: string | null
  outlined?: { systems: readonly Listed<string>[]; colour: string } | null
  locked?: readonly string[]
  open?: readonly string[]
  onSelect?: (key: string | null) => void
  onDrop?: (from: string, to: string) => void
  reveal?: object | null
  height?: object | number | string
  named?: boolean
  seats?: readonly MapSeat[]
  placers?: Readonly<Record<string, number>>
  controls?: 'over' | 'below' | 'none'
  actions?: ReactNode
  boardSx?: object
}

export function BoardView({ map, expansions, bare = false, shaping = false, positions = none, colouring = 'none', selected = null, outlined = null, locked = [], open = [], onSelect, onDrop, reveal = null, height = '100%', named = false, seats, placers, controls = 'over', actions, boardSx }: BoardViewProps) {
  const places = useMemo(() => {
    const find = tileFinder(map, expansions)
    const onBoard = map.spaces.map((space) => ({ key: spaceKey(space), at: middle(space), space, seat: space.kind === 'home' ? space.seat : null, tile: bare && space.kind === 'system' ? undefined : find(spaceKey(space)) }))
    const outside = positions.map((p) => ({ key: spaceKey(p), at: middle(p), space: null, seat: null, tile: undefined }))
    const beside = bare || shaping ? [] : asides(map).map(({ key, at, seat }) => ({ key, at, space: null, seat, tile: find(key) }))
    return [...onBoard, ...beside, ...outside]
  }, [map, expansions, bare, shaping, positions])
  const outside = useMemo(() => new Set(positions.map(spaceKey)), [positions])
  const bounds = useMemo(() => extent(places.map((p) => p.at)), [places])
  const selectedAt = places.find((p) => p.key === selected)?.at ?? null
  const { frame, view, zoomedIn, fit, zoom, bring, handlers } = useBoardView({
    bounds,
    selectedAt,
    onSelect,
    still: controls === 'none',
    canGrab: (key, pointerType) => !!onDrop && pointerType === 'mouse' && key === selected && !!map.tiles[key],
    onRelease: (from, onto) => {
      if (onto && onto !== from && map.spaces.some((s) => spaceKey(s) === onto && s.kind === 'system')) onDrop!(from, onto)
    },
  })

  const latestAt = useRef(selectedAt)
  useEffect(() => {
    latestAt.current = selectedAt
  })
  useEffect(() => {
    if (reveal && latestAt.current) bring(latestAt.current)
  }, [reveal, bring])

  const reachable = places.filter((p) => shaping || p.space?.kind !== 'lane')
  const focusable = reachable.some((p) => p.key === selected) ? selected : '0,0'
  const keyboard = (event: KeyboardEvent<SVGElement>, key: string, at: Point) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onSelect?.(key)
      return
    }
    const way = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, Point>)[event.key]
    if (!way) return
    event.preventDefault()
    const steps = reachable.flatMap((p) => {
      const [dx, dy] = [p.at[0] - at[0], p.at[1] - at[1]]
      const forward = dx * way[0] + dy * way[1]
      return p.key !== key && forward > 1 ? [{ key: p.key, cost: forward + 2 * Math.abs(dx * way[1] + dy * way[0]) }] : []
    })
    const next = steps.sort((a, b) => a.cost - b.cost)[0]
    if (next) frame.current?.querySelector<SVGElement>(`[data-space="${next.key}"]`)?.focus()
  }

  const marks = useMemo(() => borders(map, colouring, selected, seats, placers), [map, colouring, selected, seats, placers])
  const worms = bare ? [] : wormLines(places, selected)
  const at = new Map(places.map((p) => [p.key, p.at]))
  const far = view.k < READABLE
  const transform = `translate(${view.x}px, ${view.y}px) scale(${view.k})`
  const label = (place: (typeof places)[number]) => {
    const words = copy.map.space
    if (outside.has(place.key)) return words.outside
    const mark = marks.find((m) => m.key === place.key)
    const note = !mark ? '' : 'seats' in mark ? `. ${(colouring === 'placer' ? words.placedIn : words.countsFor)(mark.seats.map((seat) => seat + 1).join(' '))}` : `. ${words.moves(mark.moves)}`
    const system = place.tile && systemLabel(place.tile, named)
    if (place.seat !== null) {
      const { seat } = place
      const name = seats?.[seat]?.name
      return (name ? words.homeOf(seat + 1, name, system) : words.home(seat + 1, system)) + note
    }
    return (system ?? words.empty) + (locked.includes(place.key) ? `. ${words.locked}` : '') + (open.includes(place.key) ? `. ${words.open}` : '') + note
  }

  const below = controls === 'below'
  const buttons = (
    <Stack direction={below ? 'row' : 'column'} sx={{ ...(below ? { justifyContent: 'flex-end', py: 1, [wide]: { gridColumn: 2, py: 0 } } : { position: 'absolute', right: 8, bottom: 8 }), gap: below ? 1 : 0.5, '& button': { bgcolor: 'background.paper', border: 1, borderColor: 'divider', width: 40, height: 40, fontSize: 20 } }}>
      <IconButton aria-label={copy.map.zoomIn} onClick={() => zoom(1.3)}>{copy.symbols.plus}</IconButton>
      <IconButton aria-label={copy.map.zoomOut} onClick={() => zoom(1 / 1.3)}>{copy.symbols.minus}</IconButton>
      <IconButton aria-label={copy.map.fit} onClick={fit}>{copy.symbols.fit}</IconButton>
    </Stack>
  )
  const board = (
    <Box sx={{ position: 'relative', height, minHeight: 200, overflow: 'hidden', borderRadius: 1, bgcolor: '#070910', ...flow }}>
      <Box
        ref={frame}
        {...(controls === 'none' ? {} : handlers)}
        sx={{ position: 'absolute', inset: 0, userSelect: 'none', ...(controls === 'none' ? {} : { touchAction: zoomedIn ? 'none' : 'pan-y', cursor: 'grab' }) }}
      >
        <Box aria-hidden sx={{ position: 'absolute', transformOrigin: '0 0' }} style={{ transform }}>
          {places.map(({ key, at: [x, y], space, tile }) => (
            <Box key={key} sx={{ position: 'absolute', width: 206, pointerEvents: 'none' }} style={{ left: x - 103, top: y - 89.6, transform: space?.kind === 'lane' ? `rotate(${space.turn * 60}deg)` : undefined }}>
              {tile && <SystemTile id={tile.id} size={far ? 'map' : 'full'} named={named} turn={space?.kind === 'lane' ? space.turn : 0} />}
            </Box>
          ))}
        </Box>
        <Box component="svg" role="group" aria-label={copy.map.board} sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', '& [role=button]:focus': { outline: 'none' }, '& [role=button]:focus-visible': { outline: 'none', stroke: '#fff', strokeWidth: 8 } }}>
          <g style={{ transform, transformOrigin: '0 0' }}>
            {places.map((place) => {
              const [x, y] = place.at
              if (place.space?.kind === 'lane') return null
              if (outside.has(place.key)) return <polygon key={place.key} points={hexPoints} transform={`translate(${x} ${y}) scale(.9)`} fill="none" stroke="#3d4868" strokeWidth={4} strokeDasharray="3 9" strokeLinecap="round" />
              const { seat } = place
              const home = seat !== null
              return (
                <g key={place.key} transform={`translate(${x} ${y})`}>
                  {home && <polygon points={hexPoints} fill="none" stroke={seatEdge(colourOf(seats, seat))} strokeWidth={12} transform="scale(.97)" />}
                  {(home || !place.tile) && <polygon points={hexPoints} fill={place.tile ? 'none' : '#0e1220'} stroke={home ? colourOf(seats, seat) : '#2c3550'} strokeWidth={home ? 6 : 3} strokeDasharray={home ? undefined : '8 8'} transform="scale(.97)" />}
                </g>
              )
            })}
            {marks.map((mark) => {
              const paths = borderPaths(at.get(mark.key)!, mark.colours)
              return (
                <g key={mark.key} fill="none" strokeLinecap="round" strokeLinejoin="round">
                  {paths.map(({ colour, d }) => <path key={colour} d={d} stroke={seatEdge(colour)} strokeWidth={14} />)}
                  {paths.map(({ colour, d }) => <path key={colour} d={d} stroke={colour} strokeWidth={9} />)}
                </g>
              )
            })}
            {marks.map((mark) => {
              if (!('moves' in mark)) return null
              const [x, y] = at.get(mark.key)!
              const place = places.find((p) => p.key === mark.key)
              const drawn = !!place?.tile
              const seat = place?.seat ?? null
              const home = seat !== null
              const named = home && !!seats?.[seat]?.name
              const size = far ? (home && drawn ? 44 : 56) : 26
              const [nx, ny, anchor] = home ? (drawn ? (named ? [x + 52, y + 66, 'end' as const] : [x + 58, y - 14, 'end' as const]) : [x, y + 48, 'middle' as const]) : drawn ? [x + 41, y - 38, 'end' as const] : [x, y + size * 0.35, 'middle' as const]
              return (
                <text key={mark.key} x={nx} y={ny} textAnchor={anchor} fontSize={size} fontWeight={700} fill="#fff" stroke="#000" strokeWidth={size * 0.2} paintOrder="stroke">{mark.moves}</text>
              )
            })}
            {places.map(({ key, at: [x, y], seat, tile }) => {
              if (seat === null) return null
              const name = seats?.[seat]?.name
              const size = tile ? (far ? 36 : 24) : far ? 44 : 34
              const top = tile ? (far ? -52 : -58) : far ? -12 : -6
              const least = far ? Math.min(34, Math.max(27, SMALLEST / view.k)) : 18
              const label = name
                ? fitInHexagon(name, { size, least, top, lowest: tile ? (far ? 6 : -9) : 20, edge: marks.some((mark) => mark.key === key) ? 18 : 6 })
                : { text: copy.map.seat(seat + 1), size, y: top }
              return <text key={key} x={x} y={y + label.y} fontSize={label.size} textAnchor="middle" fontWeight={700} fill="#fff" stroke="#070910" strokeWidth={5} paintOrder="stroke">{label.text}</text>
            })}
            {outlined?.systems.map(({ name: key, shared }) => at.has(key) && (
              <g key={key} data-outline={key} transform={`translate(${at.get(key)}) scale(.96)`} fill="none" strokeDasharray={shared ? '30 20' : undefined} strokeDashoffset={shared ? -10 : undefined}>
                <polygon points={hexPoints} stroke={seatEdge(outlined.colour)} strokeWidth={14} />
                <polygon points={hexPoints} stroke={outlined.colour} strokeWidth={8} />
              </g>
            ))}
            {open.map((key) => at.has(key) && <polygon key={key} data-open={key} points={hexPoints} transform={`translate(${at.get(key)}) scale(.94)`} fill={gold} fillOpacity={0.14} stroke={gold} strokeWidth={9} />)}
            {worms.map((line) => (
              <g key={line.partner + line.worm} data-worm={line.partner}>
                <polygon points={hexPoints} transform={`translate(${at.get(line.partner)}) scale(.97)`} fill={wormColours[line.worm]} fillOpacity={0.16} stroke={wormColours[line.worm]} strokeWidth={6} />
                <path d={`M${line.from}L${line.to}`} stroke={wormColours[line.worm]} strokeWidth={5} opacity={0.5} />
                <path className="flow" d={`M${line.from}L${line.to}`} stroke="#fff" />
                <path className="back" d={`M${line.from}L${line.to}`} stroke={wormColours[line.worm]} />
              </g>
            ))}
            {locked.map((key) => at.has(key) && <text key={key} x={at.get(key)![0] - 66} y={at.get(key)![1] - 40} fontSize={28}>{copy.symbols.lock}</text>)}
            {selected && at.has(selected) && <polygon points={hexPoints} transform={`translate(${at.get(selected)}) scale(.97)`} fill="none" stroke="#fff" strokeWidth={8} />}
            {onSelect && reachable.map((place) => (
              <polygon
                key={place.key}
                data-space={place.key}
                role="button"
                tabIndex={place.key === focusable ? 0 : -1}
                aria-label={label(place)}
                aria-pressed={place.key === selected}
                points={hexPoints}
                transform={`translate(${place.at})`}
                fill="transparent"
                onKeyDown={(event) => keyboard(event, place.key, place.at)}
              />
            ))}
          </g>
        </Box>
      </Box>
      {controls === 'over' && buttons}
    </Box>
  )
  if (!below) return board
  return (
    <Box sx={{ display: 'contents', [wide]: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 1 } }}>
      <Box sx={{ ...boardSx, [wide]: { display: 'contents' } }}>
        <Box sx={{ gridColumn: '1 / -1' }}>{board}</Box>
        {buttons}
      </Box>
      {actions && <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, [wide]: { gridRow: 2, gridColumn: 1 } }}>{actions}</Stack>}
    </Box>
  )
}
