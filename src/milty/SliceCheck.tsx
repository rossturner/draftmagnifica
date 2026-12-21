import { Alert, Button, Card, CardContent, Stack, Typography } from '@mui/material'
import { useState } from 'react'
import { answer, api } from '../api.ts'
import { copy } from '../copy.ts'
import { StartDraft } from '../game/Manage.tsx'
import { SystemDialog } from '../game/SystemDialog.tsx'
import { gameMap } from '../game/gameMap.ts'
import type { Game } from '../game/model.ts'
import { useChange } from '../game/useChange.ts'
import { useBusy } from '../live/busy.ts'
import { tileById } from '../../worker/map/tiles.ts'
import { has, legendary, type SliceRules } from '../../worker/milty/rules.ts'
import { sliceValue } from '../../worker/milty/value.ts'
import { sliceLetter } from './miltyModel.ts'
import { SliceCard } from './SliceCard.tsx'
import { SliceRulesDialog } from './SliceRulesDialog.tsx'

const words = copy.milty

function totals(slices: readonly (readonly string[])[]) {
  const tiles = slices.flat()
  const values = slices.map((s) => sliceValue(s))
  return words.check.totals(
    tiles.filter(has('alpha')).length,
    tiles.filter(has('beta')).length,
    tiles.filter(legendary).length,
    tiles.filter((id) => tileById.get(id)?.type === 'red').length,
    Math.min(...values).toFixed(1),
    Math.max(...values).toFixed(1),
  )
}

export function SliceCheck({ game }: { game: Game }) {
  const change = useChange(game.id)
  const [rules, setRules] = useState(false)
  const [system, setSystem] = useState<string | null>(null)
  useBusy(rules)
  const milty = game.milty!
  const drawn = gameMap(game)
  const param = { gameId: game.id }
  const reroll = (slice: number | null) => change.mutate(() => answer(api.games[':gameId'].milty.reroll.$post({ param, json: { slice } })))
  const save = (next: SliceRules) => change.mutate(() => answer(api.games[':gameId'].milty.rules.$put({ param, json: { rules: next } })), { onSuccess: () => setRules(false) })
  const random = milty.source === 'random'
  const refused = change.error && !rules ? change.error.message : undefined
  return (
    <Card>
      <CardContent>
        <Typography variant="h5" component="h2" gutterBottom>{words.check.title}</Typography>
        <Typography sx={{ mb: 2 }}>{random ? words.check.prompt : words.check.pastedPrompt}</Typography>
        {refused && <Alert severity="error" sx={{ mb: 2 }}>{refused}</Alert>}
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1, mb: 2 }}>
          <StartDraft game={game} change={change} />
          {random && <Button variant="outlined" onClick={() => reroll(null)} disabled={change.isPending}>{words.check.rerollAll}</Button>}
          {random && <Button variant="outlined" onClick={() => { change.reset(); setRules(true) }}>{words.rulesButton}</Button>}
        </Stack>
        {milty.slices.length > 0 && <Typography variant="body2" sx={{ mb: 2 }}>{totals(milty.slices)}</Typography>}
        <Stack spacing={2}>
          {milty.slices.map((_, index) => (
            <SliceCard
              key={sliceLetter(index)}
              game={game}
              index={index}
              onSystem={setSystem}
              action={random && <Button size="small" variant="outlined" onClick={() => reroll(index)} disabled={change.isPending}>{words.check.reroll}</Button>}
            />
          ))}
        </Stack>
      </CardContent>
      {rules && <SliceRulesDialog style={milty.style} rules={milty.rules} error={change.error?.message} onSave={save} onClose={() => setRules(false)} />}
      {system && drawn && <SystemDialog game={game} drawn={drawn} at={{ tile: system }} onClose={() => setSystem(null)} />}
    </Card>
  )
}
