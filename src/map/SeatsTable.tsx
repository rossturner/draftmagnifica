import { Box, Button, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { type Ingredient, type Listed, type SeatReport, type Weights } from '../../worker/map/value.ts'
import type { ReactNode } from 'react'
import { amount, copy } from '../copy.ts'
import { changedWeights } from '../../worker/map/link.ts'
import { SPEND } from './overlay.ts'
import { colourOf, type MapSeat, seatEdge } from './scene.ts'

const words = copy.map.seats
const info = copy.map.info

const counts = (of: Record<string, number>, name: (key: string) => string) => Object.entries(of).map(([key, n]) => `${name(key)} ${amount(n)}`).join(', ') || words.none
const named = (items: Listed<string>[], name: (key: string) => string) => items.map((i) => (i.shared ? words.shared(name(i.name)) : name(i.name))).join(', ') || words.none

function Points({ worth }: { worth: number }) {
  if (Math.abs(worth) <= 0.004) return null
  return <Box component="span" sx={{ fontWeight: 600, whiteSpace: 'nowrap', color: worth > 0 ? 'success.main' : 'error.main' }}>{words.adds(worth)}</Box>
}

const spend = (kind: 'res' | 'inf', n: number) => <Box component="span" sx={{ color: SPEND[kind], fontWeight: 600 }}>{amount(n)}</Box>

export function SeatsTable({ reports, weights, chosen, seats, scored = true, explained = true, heading = words.seat, iconOf, onChoose, onEdit }: { reports: SeatReport[]; weights: Weights; chosen: number | null; seats?: readonly MapSeat[]; scored?: boolean; explained?: boolean; heading?: string; iconOf?: (seat: number) => ReactNode; onChoose?: (seat: number) => void; onEdit: (() => void) | null }) {
  const anomalies = (r: SeatReport) => {
    const found = Object.entries(r.anomalies)
    if (!found.length) return words.none
    return found.map(([kind, { amount: n, worth }]) => (
      <Box key={kind}>{`${info.anomaly[kind]?.[0] ?? kind} ${n === 1 ? '' : `${amount(n)} `}`}{scored && <Points worth={worth} />}</Box>
    ))
  }
  const columns: [string, (r: SeatReport) => ReactNode, Ingredient?][] = [
    [words.resources, (r) => spend('res', r.res), 'res'],
    [words.influence, (r) => spend('inf', r.inf), 'inf'],
    [words.planets, (r) => <>{words.stations(r.planets, r.parts.station)}{scored && <Box><Points worth={r.parts.planets + r.parts.station} /></Box>}</>],
    [words.beside, (r) => amount(r.beside)],
    [words.open, (r) => words.openOf(r.open.open, r.open.systems)],
    [words.tech, (r) => named(r.tech, (t) => info.tech[t] ?? t), 'tech'],
    [words.legendary, (r) => named(r.legendary, (n) => n), 'legendary'],
    [words.anomalies, anomalies],
    [words.wormholes, (r) => named(r.wormholes, (w) => info.wormholeKind(w)), 'wormholes'],
    [words.rex, (r) => words.through(r.rex, r.through.map((kind) => copy.tile.anomalies[kind] ?? kind)), 'path'],
    [words.empty, (r) => amount(r.empty)],
    [words.traits, (r) => counts(r.traits, (t) => info.trait[t] ?? t)],
  ]
  const changed = scored ? changedWeights(weights) : []
  const explanations = !explained ? [] : scored ? [words.points, `${words.help} ${words.nearness}`, words.guide, `${words.start} ${words.blueOnly}`] : [words.help, words.start]
  const nameOf = (seat: number) => seats?.[seat]?.name
  return (
    <Box>
      {explanations.map((text) => <Typography key={text} variant="body2" color="textSecondary" sx={{ mb: 1 }}>{text}</Typography>)}
      {changed.length > 0 && <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>{words.changed(changed.map((name) => [copy.map.scoring.weight[name], weights[name]]))}</Typography>}
      {onEdit && <Button variant="outlined" size="small" onClick={onEdit} sx={{ mb: 1 }}>{copy.map.scoring.edit}</Button>}
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small" sx={{ '& .MuiTableCell-root': { px: 1, verticalAlign: 'top' } }}>
          <TableHead>
            <TableRow>
              <TableCell>{heading}</TableCell>
              {scored && <TableCell>{words.value}</TableCell>}
              {columns.map(([title]) => <TableCell key={title}>{title}</TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {reports.map((r) => (
              <TableRow key={r.seat} selected={r.seat === chosen}>
                <TableCell component="th" scope="row" sx={{ whiteSpace: 'nowrap' }}>
                  {iconOf?.(r.seat) ?? <Box component="span" sx={{ display: 'inline-block', width: 14, height: 14, mr: 1, borderRadius: '50%', verticalAlign: '-2px', border: 2, borderColor: seatEdge(colourOf(seats, r.seat)), bgcolor: colourOf(seats, r.seat) }} />}
                  {onChoose ? (
                    <Box component="button" type="button" aria-label={nameOf(r.seat) ? copy.game.table.seat(r.seat + 1, nameOf(r.seat)!) : undefined} aria-pressed={r.seat === chosen} onClick={() => onChoose(r.seat)} sx={{ all: 'unset', cursor: 'pointer', fontWeight: 600, textDecoration: 'underline', '&:focus-visible': { outline: '2px solid' } }}>
                      {nameOf(r.seat) ?? copy.map.seat(r.seat + 1)}
                    </Box>
                  ) : (
                    <Box component="span" sx={{ fontWeight: 600 }}>{nameOf(r.seat) ?? copy.map.seat(r.seat + 1)}</Box>
                  )}
                </TableCell>
                {scored && <TableCell sx={{ fontWeight: 700 }}>{amount(r.value)}</TableCell>}
                {columns.map(([title, cell, part]) => (
                  <TableCell key={title}>
                    {cell(r)}
                    {scored && part && <Box><Points worth={r.parts[part]} /></Box>}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Box>
  )
}
