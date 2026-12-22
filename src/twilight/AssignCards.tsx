import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Radio, RadioGroup, Stack, Typography } from '@mui/material'
import { useId, useState } from 'react'
import { answer, api } from '../api.ts'
import { copy } from '../copy.ts'
import { Refused } from '../game/BanRank.tsx'
import { type Game, miltyOf } from '../game/model.ts'
import type { Change } from '../game/useChange.ts'
import { useBusy } from '../live/busy.ts'
import { chosenTile, gold } from '../theme.ts'
import { CardIcon, HomeSystem, PriorityNumber, StartingUnits } from './CardParts.tsx'
import { ChoosingList } from './ChoosingList.tsx'
import { KingRanking } from './KingRanking.tsx'
import { useCardName } from './useCardName.ts'
import { choosePart, type Part, type Parts, usedFor } from './twilightModel.ts'

const a = copy.twilight.assign
const parts = copy.twilight.parts
const order: Part[] = ['priority', 'home', 'units']

function PartOption({ part, card, value, selected, usedElsewhere }: { part: Part; card: string; value: string; selected: boolean; usedElsewhere: Part | null }) {
  const name = useCardName()
  const id = useId()
  const nameId = `${id}-name`
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', border: 1, borderColor: selected ? gold : 'divider', boxShadow: selected ? `inset 0 0 0 1px ${gold}` : 'none', bgcolor: selected ? chosenTile : 'transparent', borderRadius: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', flexGrow: 1, gap: 1.5, px: 1.5, py: 1 }}>
        <Radio value={value} size="small" sx={{ p: 0.5 }} slotProps={{ input: { id, 'aria-labelledby': nameId } }} />
        <Box component="label" htmlFor={id} sx={{ display: 'flex', alignItems: 'center', flexGrow: 1, cursor: 'pointer', minHeight: 48 }}>
          {part === 'priority' && <PriorityNumber card={card} size={34} />}
          {part === 'home' && <HomeSystem card={card} width={190} />}
          {part === 'units' && <StartingUnits card={card} />}
        </Box>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px 8px', px: 1.75, py: 0.875, borderTop: 1, borderColor: 'divider' }}>
        <CardIcon card={card} size={18} />
        <Typography id={nameId} component="label" htmlFor={id} variant="caption" sx={{ flexGrow: 1, cursor: 'pointer' }}>
          {copy.twilight.from(name(card))}
        </Typography>
        {usedElsewhere && (
          <Typography variant="caption" color="primary">
            {parts[usedElsewhere].used}
          </Typography>
        )}
      </Box>
    </Box>
  )
}

const partsOf = (assigned: { priority: string; home: string; units: string } | null): Parts => (assigned ? { priority: assigned.priority, home: assigned.home, units: assigned.units } : {})

export function AssignCards({ game, change }: { game: Game; change: Change }) {
  const mine = game.twilight!.me
  const saved = partsOf(mine?.assigned ?? null)
  const [chosen, setChosen] = useState<Parts>(saved)
  const [ranked, setRanked] = useState<string[]>(mine?.kingIds ?? [])
  const [editing, setEditing] = useState(false)
  const [warning, setWarning] = useState<{ part: Part; card: string; from: Part } | null>(null)
  const name = useCardName()
  const dirty = order.some((part) => chosen[part] !== saved[part]) || ranked.join() !== (mine?.kingIds ?? []).join()
  const sent = mine?.assigned != null && !editing
  useBusy(!!mine && !sent && dirty)
  if (!mine) {
    return (
      <Stack spacing={2.5}>
        <Alert severity="info">{miltyOf(game) ? a.organiserCards : a.organiser}</Alert>
        <ChoosingList game={game} />
      </Stack>
    )
  }
  const cards = mine.kept.map((k) => k.card)
  const missing = order.filter((part) => !chosen[part]).length
  const ranking = !miltyOf(game)
  const short = ranking ? game.players.length - ranked.length : 0
  const ready = missing === 0 && short <= 0
  const reload = (next: boolean) => {
    setChosen(saved)
    setRanked(mine.kingIds)
    setEditing(next)
    change.reset()
  }
  const pick = (part: Part, card: string) => {
    const from = usedFor(chosen, card)
    if (from && from !== part) setWarning({ part, card, from })
    else setChosen(choosePart(chosen, part, card))
  }
  const submit = () =>
    change.mutate(
      () => answer<Game>(api.games[':gameId'].twilight.assignment.$put({ param: { gameId: game.id }, json: { priority: chosen.priority!, home: chosen.home!, units: chosen.units!, kingIds: ranked } })),
      { onSuccess: () => setEditing(false) },
    )
  return (
    <Stack spacing={2.5}>
      {sent ? (
        <Box>
          <Typography sx={{ mb: 2 }}>{ranking ? a.sent : a.sentCards}</Typography>
          <Button variant="outlined" onClick={() => reload(true)}>
            {a.change}
          </Button>
        </Box>
      ) : (
        <Box>
          <Typography sx={{ mb: 1 }}>{ranking ? a.prompt : a.promptCards}</Typography>
          <Refused change={change} />
          {order.map((part) => (
            <Box key={part} sx={{ py: 2, borderBottom: 1, borderColor: 'divider' }}>
              <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700 }}>
                {parts[part].title}
              </Typography>
              <Typography variant="body2" color="textSecondary" sx={{ mb: 1.25 }}>
                {parts[part].help}
              </Typography>
              <RadioGroup aria-label={parts[part].title} value={chosen[part] ?? ''} onChange={(event) => pick(part, event.target.value)} sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 270px), 1fr))' }}>
                {cards.map((card) => (
                  <PartOption key={card} part={part} card={card} value={card} selected={chosen[part] === card} usedElsewhere={usedFor(chosen, card) !== part ? usedFor(chosen, card) : null} />
                ))}
              </RadioGroup>
            </Box>
          ))}
          {ranking && (
            <Box sx={{ mt: 2.5 }}>
              <KingRanking ranked={ranked} onChange={setRanked} minimum={game.players.length} expansionIds={game.expansionIds} />
            </Box>
          )}
          <Stack direction="row" spacing={1.5} sx={{ mt: 2.5 }}>
            <Button variant="contained" size="large" disabled={!ready || change.isPending} onClick={submit}>
              {missing > 0 ? a.cards : short > 0 ? a.more(short) : a.submit}
            </Button>
            {mine.assigned && (
              <Button size="large" onClick={() => reload(false)}>
                {a.cancel}
              </Button>
            )}
          </Stack>
        </Box>
      )}
      <ChoosingList game={game} />
      {warning && (
        <Dialog open onClose={() => setWarning(null)} aria-labelledby="use-card">
          <DialogTitle id="use-card">{a.warnTitle(name(warning.card), parts[warning.part].lower)}</DialogTitle>
          <DialogContent>
            <DialogContentText>{a.warnBody(parts[warning.from].lower)}</DialogContentText>
          </DialogContent>
          <DialogActions>
            <Button autoFocus onClick={() => setWarning(null)}>
              {a.cancel}
            </Button>
            <Button
              variant="contained"
              onClick={() => {
                setChosen(choosePart(chosen, warning.part, warning.card))
                setWarning(null)
              }}
            >
              {a.warnConfirm(parts[warning.part].lower)}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </Stack>
  )
}
