import { Box, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { type Ingredient, ingredients, type Listed, type SeatReport, type Weight, type Weights } from '../../worker/map/value.ts'
import { amount, copy } from '../copy.ts'
import { changedWeights } from './link.ts'
import { seatColours, seatEdge } from './scene.ts'

const words = copy.map.seats
const info = copy.map.info

const counts = (of: Record<string, number>, name: (key: string) => string) => Object.entries(of).map(([key, n]) => `${name(key)} ${amount(n)}`).join(', ') || words.none
const named = (items: Listed<string>[], name: (key: string) => string) => items.map((i) => (i.shared ? words.shared(name(i.name)) : name(i.name))).join(', ') || words.none

const behind: Record<Ingredient, Weight[]> = { tech: ['tech'], legendary: ['legendary', 'hopesEnd', 'industrex', 'emelpar'], station: ['station'], scar: ['scar'], path: ['distance', 'supernova', 'nebula'] }

export function SeatsTable({ reports, weights, chosen, onChoose }: { reports: SeatReport[]; weights: Weights; chosen: number | null; onChoose: (seat: number) => void }) {
  const columns: [string, (r: SeatReport) => string][] = [
    [words.value, (r) => amount(r.value)],
    [words.resources, (r) => amount(r.res)],
    [words.influence, (r) => amount(r.inf)],
    [words.planets, (r) => amount(r.planets)],
    [words.tech, (r) => named(r.tech, (t) => info.tech[t] ?? t)],
    [words.legendary, (r) => named(r.legendary, (n) => n)],
    [words.anomalies, (r) => counts(r.anomalies, (k) => info.anomaly[k]?.[0] ?? k)],
    [words.empty, (r) => amount(r.empty)],
    [words.wormholes, (r) => named(r.wormholes, (w) => info.wormholeKind(w))],
    [words.traits, (r) => counts(r.traits, (t) => info.trait[t] ?? t)],
    [words.rex, (r) => amount(r.rex)],
  ]
  const changed = changedWeights(weights)
  const shown = reports.find((r) => r.seat === chosen)
  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{words.help}</Typography>
      {changed.length > 0 && <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{words.changed(changed.map((name) => [copy.map.option.weight[name], weights[name]]))}</Typography>}
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small" sx={{ '& .MuiTableCell-root': { px: 1 } }}>
          <TableHead>
            <TableRow>
              <TableCell>{words.seat}</TableCell>
              {columns.map(([title]) => <TableCell key={title}>{title}</TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {reports.map((r) => (
              <TableRow key={r.seat} selected={r.seat === chosen}>
                <TableCell component="th" scope="row" sx={{ whiteSpace: 'nowrap' }}>
                  <Box component="span" sx={{ display: 'inline-block', width: 14, height: 14, mr: 1, borderRadius: '50%', verticalAlign: '-2px', border: 2, borderColor: seatEdge(seatColours[r.seat % 9]!), bgcolor: seatColours[r.seat % 9] }} />
                  <Box component="button" type="button" aria-pressed={r.seat === chosen} onClick={() => onChoose(r.seat)} sx={{ all: 'unset', cursor: 'pointer', fontWeight: 600, textDecoration: 'underline', '&:focus-visible': { outline: '2px solid' } }}>
                    {copy.map.seat(r.seat + 1)}
                  </Box>
                </TableCell>
                {columns.map(([title, cell]) => <TableCell key={title}>{cell(r)}</TableCell>)}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
      {shown && (
        <Box sx={{ mt: 2 }}>
          <Typography sx={{ fontWeight: 600 }}>{words.breakdown(shown.seat + 1)}</Typography>
          <Typography variant="body2">{`${words.spend}: ${amount(shown.parts.spend)}`}</Typography>
          {ingredients.filter((i) => behind[i].some((name) => weights[name] !== 0)).map((i) => <Typography key={i} variant="body2">{`${words.ingredient[i]}: ${amount(shown.parts[i])}`}</Typography>)}
        </Box>
      )}
    </Box>
  )
}
