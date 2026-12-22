import { Alert, Box, Button, Card, CardContent, Menu, MenuItem, Stack, Typography, useMediaQuery, useTheme } from '@mui/material'
import { useState } from 'react'
import { afterStatus, phasesFor } from '../../worker/play/cards.ts'
import { copy } from '../copy.ts'
import { type Game, hasEdicts, playerName } from '../game/model.ts'
import { PlayerSentence } from '../game/PlayerName.tsx'
import { useBusy } from '../live/busy.ts'
import { gold, navy } from '../theme.ts'
import { ActionPanel } from './ActionPanel.tsx'
import { AgendaPanel } from './AgendaPanel.tsx'
import { BenedictionPanel } from './BenedictionPanel.tsx'
import { EdictsPanel } from './EdictsPanel.tsx'
import { leader, phaseName } from './historyText.ts'
import { LawsPanel } from './LawsPanel.tsx'
import { ObjectivesPanel } from './ObjectivesPanel.tsx'
import { Panel } from './Panel.tsx'
import { useOpen } from './open.ts'
import { Totals } from './PointsTab.tsx'
import { StrategyPanel } from './StrategyPanel.tsx'
import { UndoLatest } from './UndoLatest.tsx'
import type { Recorder } from './useRecord.ts'

const p = copy.play

function Top({ game, recorder }: { game: Game; recorder: Recorder }) {
  const play = game.play!
  const [menu, setMenu] = useState<HTMLElement | null>(null)
  const open = useOpen()
  useBusy(!!menu)
  return (
    <Card>
      <CardContent>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
          <Typography variant="h5" component="h2" sx={{ flexGrow: 1 }}>{p.round(play.round)}</Typography>
          <Button size="small" aria-haspopup="menu" aria-expanded={!!menu} onClick={(event) => setMenu(event.currentTarget)}>{p.more}</Button>
        </Stack>
        <Box component="ol" aria-label={p.phasesLabel} sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 0.5, p: 0, m: 0, mt: 1, listStyle: 'none' }}>
          {phasesFor(game.mode).map((phase) => {
            const now = phase === play.phase
            return (
              <Box component="li" key={phase} aria-current={now ? 'step' : undefined} sx={{ textAlign: 'center', fontSize: 13, fontWeight: 600, py: 0.5, borderRadius: 1, bgcolor: now ? gold : 'rgba(255,255,255,0.05)', color: now ? navy : 'text.secondary' }}>
                {p.phases[phase]}
              </Box>
            )
          })}
        </Box>
        <Stack direction="row" sx={{ alignItems: 'center', mt: 1 }}>
          <Typography variant="body2" sx={{ flexGrow: 1 }}>
            {play.speaker && <PlayerSentence say={p.speakerIs} game={game} playerId={play.speaker} />}
          </Typography>
          <Button size="small" disabled={recorder.blocked} onClick={() => open({ kind: 'speaker' })}>{p.changeSpeaker}</Button>
        </Stack>
        {hasEdicts(game) && (
          <Stack direction="row" sx={{ alignItems: 'center' }}>
            <Typography variant="body2" sx={{ flexGrow: 1 }}>
              {play.tyrant ? <PlayerSentence say={p.tyrantIs} game={game} playerId={play.tyrant} /> : p.noTyrant}
            </Typography>
            <Button size="small" disabled={recorder.blocked} onClick={() => open({ kind: 'tyrant' })}>{p.changeTyrant}</Button>
          </Stack>
        )}
        <UndoLatest game={game} recorder={recorder} />
        <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)}>
          <MenuItem disabled={!play.backTo || recorder.blocked} onClick={() => { setMenu(null); recorder.send({ kind: 'previous', counter: play.counter }) }}>{play.backTo ? p.previousPhase(phaseName(play.backTo.phase), play.backTo.round) : p.previousNone}</MenuItem>
        </Menu>
      </CardContent>
    </Card>
  )
}

function StatusPanel({ game, recorder }: { game: Game; recorder: Recorder }) {
  const play = game.play!
  return (
    <Panel title={p.status.title} now>
      <Typography color="textSecondary" sx={{ mb: 1 }}>{p.status.help}</Typography>
      <ObjectivesPanel game={game} recorder={recorder} />
      <Button fullWidth variant="contained" size="large" sx={{ mt: 1.5 }} disabled={recorder.blocked} onClick={() => recorder.send({ kind: 'next', counter: play.counter })}>
        {{ benediction: p.status.benediction, agenda: p.status.agenda, round: p.status.nextRound(play.round + 1) }[afterStatus(game.mode, play)]}
      </Button>
    </Panel>
  )
}

function SetupPrompt({ recorder }: { recorder: Recorder }) {
  const open = useOpen()
  return (
    <Alert severity="info" action={<Button color="inherit" size="small" disabled={recorder.blocked} onClick={() => open({ kind: 'reveal', stage: 1 })}>{p.objectives.add}</Button>}>
      {p.objectives.setup}
    </Alert>
  )
}

export function RoundTab({ game, recorder }: { game: Game; recorder: Recorder }) {
  const play = game.play!
  const open = useOpen()
  const top = leader(game)
  const reached = !play.winner && (play.totals[top.id] ?? 0) >= play.victoryPoints
  const Phase = { strategy: StrategyPanel, action: ActionPanel, status: StatusPanel, agenda: AgendaPanel, benediction: BenedictionPanel }[play.phase]
  const Rules = hasEdicts(game) ? EdictsPanel : LawsPanel
  const wide = useMediaQuery(useTheme().breakpoints.up('md'), { noSsr: true })
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '7fr 5fr' }, gap: 3, alignItems: 'start' }}>
      <Stack spacing={2}>
        {play.winner && <Alert severity="success">{p.finished(playerName(game, play.winner))}</Alert>}
        {reached && (
          <Alert severity="success" action={<Button variant="contained" disabled={recorder.blocked} onClick={() => open({ kind: 'finish' })}>{p.finish.confirm}</Button>}>
            {p.finish.reached(top.name)}
          </Alert>
        )}
        <Top game={game} recorder={recorder} />
        {play.round === 1 && play.objectives.filter((o) => !o.secret).length < 2 && <SetupPrompt recorder={recorder} />}
        <Phase game={game} recorder={recorder} />
        {!wide && <Rules game={game} recorder={recorder} />}
        {!play.winner && (
          <Box>
            <Button color="inherit" sx={{ color: 'text.secondary' }} disabled={recorder.blocked} onClick={() => open({ kind: 'finish' })}>{p.finish.quiet}</Button>
          </Box>
        )}
      </Stack>
      {wide && (
        <Stack spacing={2}>
          <Totals game={game} recorder={recorder} />
          <Rules game={game} recorder={recorder} />
        </Stack>
      )}
    </Box>
  )
}
