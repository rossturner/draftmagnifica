import { Box, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { seatFacts } from '../../worker/map/moves.ts'
import type { Space } from '../../worker/map/spaces.ts'
import { amount, copy } from '../copy.ts'
import { chosenTile } from '../theme.ts'
import type { MapSeat } from './scene.ts'

const words = copy.boards
type Fact = keyof typeof words.facts

export function BoardTable({ spaces, seats }: { spaces: readonly Space[]; seats?: readonly MapSeat[] }) {
  const facts = seatFacts(spaces)
  const rows = (Object.keys(words.facts) as Fact[]).map((fact) => {
    const values = facts.map((s) => s[fact])
    return { fact, values, differs: values.some((value) => value !== values[0] && !(Math.abs(value - values[0]!) < 1e-9)) }
  })
  const differing = rows.filter((r) => r.differs).map((r) => words.facts[r.fact])
  return (
    <Box>
      <Typography variant="h6" component="h2">{words.table}</Typography>
      <Typography variant="body2" color="text.secondary">{words.tableHelp}</Typography>
      <Typography variant="body2" sx={{ my: 1 }}>{differing.length ? words.differ(differing) : words.same}</Typography>
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell />
              {facts.map((s) => <TableCell key={s.seat} align="center">{seats?.[s.seat]?.name ?? copy.map.seat(s.seat + 1)}</TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.fact} sx={row.differs ? { bgcolor: chosenTile } : undefined}>
                <TableCell component="th" scope="row">{words.facts[row.fact]}</TableCell>
                {row.values.map((value, i) => <TableCell key={facts[i]!.seat} align="center">{amount(value)}</TableCell>)}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Box>
  )
}
