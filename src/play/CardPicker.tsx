import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, List, ListItemButton, TextField, ToggleButton, ToggleButtonGroup, Typography, useMediaQuery, useTheme } from '@mui/material'
import { type ReactNode, useId, useState } from 'react'
import { lawsFor, objectiveById, objectivesFor, secretObjectives } from '../../worker/play/cards.ts'
import { copy } from '../copy.ts'
import type { Game } from '../game/model.ts'
import { useBusy } from '../live/busy.ts'
import { PlayerPicker } from './PlayerPicker.tsx'
import type { Recorder } from './useRecord.ts'

const o = copy.play.objectives
const l = copy.play.laws

export interface Item { id: string; name: string; text?: string; find?: string; kind?: string; detail?: string; note?: string }
export interface Filter { label: string; all: string; options: Record<string, string> }

export function ListPicker({ title, items, search, empty, above, filter, onPick, onClose }: { title: string; items: readonly Item[]; search?: string; empty?: string; above?: ReactNode; filter?: Filter; onPick: (id: string) => void; onClose: () => void }) {
  useBusy(true)
  const id = useId()
  const theme = useTheme()
  const phone = useMediaQuery(theme.breakpoints.down('sm'), { noSsr: true })
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('all')
  const q = query.trim().toLowerCase()
  const shown = items.filter((item) => (kind === 'all' || item.kind === kind) && (!q || `${item.name} ${item.text ?? ''} ${item.find ?? ''}`.toLowerCase().includes(q)))
  return (
    <Dialog open onClose={onClose} aria-labelledby={id} fullWidth maxWidth="sm" fullScreen={phone}>
      <DialogTitle id={id}>{title}</DialogTitle>
      <DialogContent>
        {above}
        {search && <TextField fullWidth size="small" type="search" label={search} value={query} onChange={(event) => setQuery(event.target.value)} sx={{ mt: 1, mb: 1 }} autoComplete="off" />}
        {filter && (
          <Box role="group" aria-label={filter.label} sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 1 }}>
            {Object.entries({ all: filter.all, ...filter.options }).map(([value, name]) => (
              <ToggleButton key={value} value={value} size="small" color="primary" selected={kind === value} onChange={() => setKind(value)} sx={{ px: 1.25 }}>{name}</ToggleButton>
            ))}
          </Box>
        )}
        {shown.length === 0 ? (
          <Typography color="textSecondary" sx={{ py: 2 }}>{empty}</Typography>
        ) : (
          <List disablePadding>
            {shown.map((item) => (
              <ListItemButton key={item.id} divider onClick={() => onPick(item.id)} sx={{ px: 1, py: 1, display: 'block' }}>
                <Typography sx={{ fontWeight: 600 }}>{item.name}</Typography>
                {item.detail && <Typography variant="body2" color="textSecondary">{item.detail}</Typography>}
                {item.note && <Typography variant="body2" sx={{ color: 'warning.light' }}>{item.note}</Typography>}
                {item.text && <Typography variant="body2" color="textSecondary" sx={{ whiteSpace: 'pre-line' }}>{item.text}</Typography>}
              </ListItemButton>
            ))}
          </List>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{copy.game.cancel}</Button>
      </DialogActions>
    </Dialog>
  )
}

export function ObjectivePicker({ game, title, startStage, onPick, onClose }: { game: Game; title: string; startStage?: 1 | 2; onPick: (id: string) => void; onClose: () => void }) {
  const play = game.play!
  const revealed = new Set(play.objectives.map((r) => r.id))
  const stageOne = play.objectives.filter((r) => !r.secret && objectiveById.get(r.id)?.stage === 1).length
  const [stage, setStage] = useState<1 | 2>(startStage ?? (stageOne >= 5 ? 2 : 1))
  const items = objectivesFor(game.expansionIds).filter((item) => item.stage === stage && !revealed.has(item.id)).map((item) => ({ id: item.id, name: item.name, text: item.condition }))
  const stages = (
    <ToggleButtonGroup exclusive fullWidth size="small" color="primary" value={stage} onChange={(_, value: 1 | 2 | null) => value && setStage(value)} aria-label={o.stageLabel} sx={{ mt: 0.5 }}>
      <ToggleButton value={1}>{o.stage(1)}</ToggleButton>
      <ToggleButton value={2}>{o.stage(2)}</ToggleButton>
    </ToggleButtonGroup>
  )
  return <ListPicker title={title} items={items} search={o.search} empty={o.noMatch} above={stages} onPick={onPick} onClose={onClose} />
}

type LawStep = { kind: 'law' } | { kind: 'player'; law: string } | { kind: 'secret' } | { kind: 'scorer'; secret: string }

export function LawPicker({ game, recorder, onClose }: { game: Game; recorder: Recorder; onClose: () => void }) {
  useBusy(true)
  const play = game.play!
  const [step, setStep] = useState<LawStep>({ kind: 'law' })
  const inPlay = new Set(play.laws.map((law) => law.id))
  const laws = lawsFor(game.expansionIds).filter((law) => !inPlay.has(law.id))
  const finish = (action: Parameters<Recorder['send']>[0]) => {
    recorder.send(action)
    onClose()
  }
  if (step.kind === 'player') {
    const law = laws.find((each) => each.id === step.law)!
    return <PlayerPicker game={game} title={law.id === 'holy-planet-of-ixth' ? l.holder(law.name) : l.elected(law.name)} onPick={(playerId) => finish({ kind: 'law', law: law.id, playerId })} onClose={onClose} />
  }
  if (step.kind === 'secret') {
    return <ListPicker title={l.leaked} items={secretObjectives.filter((each) => each.expansion === 'base' || game.expansionIds.includes(each.expansion)).map((each) => ({ id: each.id, name: each.name, text: each.condition }))} search={o.search} empty={o.noMatch} onPick={(secret) => setStep({ kind: 'scorer', secret })} onClose={onClose} />
  }
  if (step.kind === 'scorer') {
    const holders = game.players.filter((p) => (play.secrets[p.id] ?? 0) > 0).map((p) => p.id)
    return <PlayerPicker game={game} title={l.leakedBy} only={holders} onPick={(scorer) => finish({ kind: 'law', law: 'classified-document-leaks', secret: step.secret, scorer })} onClose={onClose} />
  }
  return (
    <ListPicker
      title={l.addTitle}
      items={laws.map((each) => ({ id: each.id, name: each.name, text: each.text }))}
      search={l.search}
      empty={l.noMatch}
      onPick={(id) => {
        const law = laws.find((each) => each.id === id)!
        if (law.id === 'classified-document-leaks') return setStep({ kind: 'secret' })
        if (law.elects) return setStep({ kind: 'player', law: law.id })
        return finish({ kind: 'law', law: law.id })
      }}
      onClose={onClose}
    />
  )
}

