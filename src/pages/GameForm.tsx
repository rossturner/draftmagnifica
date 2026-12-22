import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  FormGroup,
  FormHelperText,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useMemo, useState } from 'react'
import { Navigate, Link as RouterLink, useNavigate, useParams } from 'react-router'
import { MAX_PLAYERS, maxPlayers } from '../../worker/draft/limits.ts'
import { expansionsIn } from '../../worker/draft/map.ts'
import type { ColourMode, Dealing, OrderMode, SpeakerMode } from '../../worker/draft/model.ts'
import type { GameView } from '../../worker/draft/view.ts'
import { type Style, styleFits, usualRulesFor } from '../../worker/milty/styles.ts'
import { ApiError, answer, api } from '../api.ts'
import { type Choice, ChoiceCards } from '../components/ChoiceCards.tsx'
import { Layout } from '../components/Layout.tsx'
import { PlannedDate } from '../components/PlannedDate.tsx'
import { Failed, LoadingCards } from '../components/Loading.tsx'
import { SmallChoice } from '../components/SmallChoice.tsx'
import { copy } from '../copy.ts'
import { useChange } from '../game/useChange.ts'
import { CountField, MiltyFactions, MiltySlices } from '../milty/MiltySettings.tsx'
import { keys, useCatalogue, useGame, useMe } from '../queries.ts'
import { LayoutSection } from './LayoutSection.tsx'
import { blank, check, type FormErrors, type FormValues, type SetupCard, type SettledLayout, fromGame, layoutError, maxDealt, maxPacksFor, miltyFits, movedLayout, styleNeed, newRow, playerName, setSizeFor, settleExpansions, setupCard, speakerFor, colourFor, toBody, twilightNeed, withPlayers } from './gameForm.ts'

const f = copy.form
const c = f.cards

function useOrganiser() {
  const me = useMe()
  return {
    known: !!me.data,
    signedIn: !!me.data?.organiser,
    name: me.data?.organiser?.displayName ?? '',
    error: me.error,
    retry: () => void me.refetch(),
  }
}

function Section({ title, help, children, cards = false }: { title: string; help?: string; children: ReactNode; cards?: boolean }) {
  return (
    <Box component="section" sx={{ py: 2.5, borderTop: 1, borderColor: 'divider' }}>
      <Typography variant="h6" component="h2">
        {title}
      </Typography>
      {help && (
        <Typography variant="body2" color="textSecondary" sx={{ mb: 1.5 }}>
          {help}
        </Typography>
      )}
      {cards && !help ? <Box sx={{ mt: 1.5 }}>{children}</Box> : children}
    </Box>
  )
}

type Destination = 'game' | 'map'
const addressOf = (gameId: string, then: Destination) => `/game/${gameId}${then === 'map' ? '/map' : ''}`

function Form({
  heading,
  initial,
  submitLabel,
  cancelTo,
  save,
  notice = null,
  onConflict,
  isNew = false,
}: {
  heading: string
  initial: FormValues
  submitLabel: string
  cancelTo: string
  save: (values: FormValues, then: Destination) => Promise<string>
  notice?: string | null
  onConflict?: (message: string) => void
  isNew?: boolean
}) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<FormErrors>({})
  const [refused, setRefused] = useState<string | null>(notice)
  const [settled, setSettled] = useState<SettledLayout | null>(isNew ? null : { slug: initial.layout.slug, players: initial.players.length })
  const { data: catalogue } = useCatalogue()
  const navigate = useNavigate()
  const max = catalogue ? maxDealt(values, catalogue) : 0
  const set = (changes: Partial<FormValues>) => setValues((now) => ({ ...now, ...changes }))
  const setPlayers = (players: FormValues['players']) => {
    set(withPlayers(values, players))
    setErrors((now) => ({ ...now, players: undefined }))
  }
  const milty = values.setup === 'milty'
  const twilight = values.mode === 'twilight'
  const miltyNeed = miltyFits(values)
  const twilightNeeds = (setup: 'standard' | 'milty') => {
    const need = twilightNeed(values, setup)
    if (need === null) return null
    if (need === 'te') return setup === 'milty' && !values.expansionIds.includes('pok') ? f.twilightNeeds.both : f.twilightNeeds.te
    if (need === 'pok') return f.twilightNeeds.pok
    return setup === 'milty' ? f.twilightNeeds.miltyPlayers : f.twilightNeeds.players
  }
  const chooseSetup = (card: SetupCard) => set({ mode: card === 'twilight' || card === 'twilightMilty' ? 'twilight' : 'standard', setup: card === 'milty' || card === 'twilightMilty' ? 'milty' : 'standard' })
  const placed = twilight ? c.map.players.twilightText : c.map.players.text
  const visible = twilight ? f.visibility.twilight : f.visibility
  const nucleusFits = styleFits('nucleus', values.players.length)
  const full = !milty && values.systemMode === 'organiser'
  const { expansionIds } = values
  const expansions = useMemo(() => expansionsIn({ expansionIds }), [expansionIds])
  const referenceSection = (
    <Section title={f.referenceCards} help={milty ? f.referenceHelpMilty : f.referenceHelp}>
      <ChoiceCards
        label={f.referenceCards}
        value={values.dealing}
        onChange={(dealing: Dealing) => set({ dealing })}
        choices={[
          { value: 'even', title: f.referenceCardCards.even.title, text: f.referenceCardCards.even.text(milty), art: 'refBalanced' },
          { value: 'random', title: f.referenceCardCards.random.title, text: f.referenceCardCards.random.text(milty), art: 'refRandom' },
        ]}
      />
      {milty && (
        <Box sx={{ mt: 1.5 }}>
          <CountField label={f.packs} value={values.packCount} fallback={values.players.length} error={errors.packCount} help={f.packsHelp(maxPacksFor(values))} onChange={(packCount) => set({ packCount })} />
        </Box>
      )}
    </Section>
  )
  const submit = useMutation({
    mutationFn: (then: Destination) => save(values, then),
    onSuccess: (path) => navigate(path),
    onError: (error) => {
      if (onConflict && error instanceof ApiError && error.status === 409) return onConflict(error.message)
      const field = error instanceof ApiError ? error.field : undefined
      const shown = field === 'plannedDate' ? values.dateKind !== 'none' : field === 'title' || field === 'note'
      if (field === 'setSize' && values.setup !== 'milty' && values.method === 'dealt_sets') setErrors({ setSize: error.message })
      else if (shown) setErrors({ [field as 'title']: error.message })
      else if (field === 'pasted' || field === 'count' || field === 'sliceCount' || field === 'poolSize' || field === 'rules' || field === 'packCount') setErrors({ [field]: error.message })
      else if (field === 'players' || field === 'playerNames') setErrors({ players: error.message })
      else setRefused(error.message)
    },
  })
  const toggleExpansion = (id: string) => {
    const on = values.expansionIds.includes(id)
    const needing = (e: string) => catalogue?.expansions.find((x) => x.id === e)?.requiresId === id
    const next = on ? values.expansionIds.filter((e) => e !== id && !needing(e)) : [...values.expansionIds, id]
    setSettled(settleExpansions(settled, values))
    set({ expansionIds: catalogue ? catalogue.expansions.map((e) => e.id).filter((e) => next.includes(e)) : next })
  }
  const setName = (key: string, name: string) => {
    set({ players: values.players.map((p) => (p.key === key ? { ...p, name } : p)) })
    setErrors((now) => {
      if (!now.names?.[key]) return now
      const { [key]: _cleared, ...names } = now.names
      return { ...now, names }
    })
  }
  const onSubmit = (then: Destination) => {
    const found = check(values, catalogue)
    setErrors(found)
    setRefused(null)
    if (Object.keys(found).length === 0) submit.mutate(then)
  }
  return (
    <Box component="form" noValidate onSubmit={(event) => (event.preventDefault(), onSubmit('game'))}>
      <Typography variant="h4" component="h1">
        {heading}
      </Typography>
      <Typography color="textSecondary" sx={{ mb: 2 }}>
        {f.intro(isNew)}
      </Typography>
      <Section title={f.titleAndDate}>
        <TextField
          fullWidth
          label={f.title}
          value={values.title}
          onChange={(event) => set({ title: event.target.value })}
          error={!!errors.title}
          helperText={errors.title}
          sx={{ mt: 1.5, mb: 2 }}
        />
        <PlannedDate values={values} set={set} error={errors.plannedDate} />
      </Section>
      <Section title={f.note}>
        <TextField
          fullWidth
          multiline
          minRows={3}
          placeholder={f.notePlaceholder}
          value={values.note}
          onChange={(event) => set({ note: event.target.value })}
          error={!!errors.note}
          helperText={errors.note}
          slotProps={{ htmlInput: { 'aria-label': f.note } }}
          sx={{ mt: 1.5 }}
        />
      </Section>
      <Section title={f.expansions} help={f.expansionsHelp}>
        <FormGroup>
          {catalogue?.expansions
            .filter((expansion) => expansion.id !== 'base')
            .map((expansion) => (
              <FormControlLabel
                key={expansion.id}
                control={
                  <Checkbox
                    checked={values.expansionIds.includes(expansion.id)}
                    disabled={!!expansion.requiresId && expansion.requiresId !== 'base' && !values.expansionIds.includes(expansion.requiresId) && !values.expansionIds.includes(expansion.id)}
                    onChange={() => toggleExpansion(expansion.id)}
                  />
                }
                label={expansion.name + ({ ds: f.fanExpansion, us: f.unchartedSpace }[expansion.id] ?? '')}
              />
            ))}
        </FormGroup>
      </Section>
      <Section title={f.players} help={f.playersHelp(maxPlayers(values.expansionIds))}>
        <Stack spacing={1.5}>
          {values.players.map((player, index) => (
            <Stack key={player.key} direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
              <TextField
                size="small"
                fullWidth
                label={f.player(index + 1)}
                placeholder={f.player(index + 1)}
                value={player.name}
                onChange={(event) => setName(player.key, event.target.value)}
                error={!!errors.names?.[player.key]}
                helperText={errors.names?.[player.key]}
              />
              <IconButton
                aria-label={f.removePlayer(index + 1)}
                onClick={() => setPlayers(values.players.filter((_, i) => i !== index))}
                sx={{ width: 40, height: 40, color: 'text.secondary', '&:hover': { color: 'text.primary' } }}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
                  <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                </svg>
              </IconButton>
            </Stack>
          ))}
        </Stack>
        {errors.players && <FormHelperText error>{errors.players}</FormHelperText>}
        {values.players.length === MAX_PLAYERS && (
          <Alert severity="warning" sx={{ mt: 1.5 }}>
            {f.nine}
          </Alert>
        )}
        <Button
          sx={{ mt: 1.5 }}
          disabled={values.players.length >= MAX_PLAYERS}
          onClick={() => setPlayers([...values.players, newRow()])}
        >
          {f.addPlayer}
        </Button>
      </Section>
      <Section title={f.setup} cards>
        <ChoiceCards
          label={f.setup}
          fourAcross
          value={setupCard(values)}
          onChange={chooseSetup}
          choices={[
            { value: 'standard', ...c.setup.steps, art: 'steps' },
            {
              value: 'milty',
              ...c.setup.milty,
              text: miltyNeed ? f.miltyNeeds[miltyNeed] : c.setup.milty.text,
              art: 'milty',
              labels: c.setup.miltyLabels,
              disabled: miltyNeed !== null,
            },
            { value: 'twilight', ...c.setup.twilightsFall, text: twilightNeeds('standard') ?? c.setup.twilightsFall.text, art: 'twilightsFall', labels: c.setup.twilightsFallLabels, disabled: twilightNeeds('standard') !== null },
            { value: 'twilightMilty', ...c.setup.twilightsFallMilty, text: twilightNeeds('milty') ?? c.setup.twilightsFallMilty.text, art: 'twilightsFallMilty', labels: c.setup.twilightsFallMiltyLabels, disabled: twilightNeeds('milty') !== null },
          ]}
        />
        {!twilight && milty && miltyNeed !== null && <FormHelperText error>{f.miltyGone}</FormHelperText>}
        {twilight && twilightNeeds(values.setup) !== null && <FormHelperText error>{f.twilightGone(milty)}</FormHelperText>}
      </Section>
      {milty && (
        <>
          <Section title={f.slices} cards>
            <ChoiceCards
              label={f.slices}
              value={values.style}
              onChange={(style: Style) => set({ style, rules: usualRulesFor[style] })}
              choices={[
                { value: 'milty', ...f.styleCards.milty, art: 'styleMilty' },
                { value: 'eq', ...f.styleCards.eq, art: 'styleEq' },
                { value: 'nucleus', ...f.styleCards.nucleus, ...(nucleusFits ? {} : { text: f.styleNeeds.nucleus }), art: 'styleNucleus', disabled: !nucleusFits },
              ]}
            />
            {styleNeed(values) !== null && <FormHelperText error>{f.styleGone}</FormHelperText>}
            <Box sx={{ mt: 1.5 }}>
              <MiltySlices values={values} errors={errors} set={set} />
            </Box>
          </Section>
          {twilight && referenceSection}
          {!twilight && (
            <Section title={f.factions} cards>
              <ChoiceCards
                label={f.factions}
                value={values.miltyBans ? 'bans' : 'pool'}
                onChange={(choice) => set({ miltyBans: choice === 'bans' })}
                choices={[
                  { value: 'pool', ...f.miltyFactionCards.pool, art: 'miltyPool' },
                  { value: 'bans', ...f.miltyFactionCards.bans, art: 'miltyBans' },
                ]}
              />
              <Box sx={{ mt: 1.5 }}>
                <MiltyFactions values={values} errors={errors} set={set} catalogue={catalogue} />
              </Box>
            </Section>
          )}
          <Section title={f.pickOrder} cards>
            <ChoiceCards
              label={f.pickOrder}
              value={values.orderMode}
              onChange={(orderMode: OrderMode) => set({ orderMode })}
              choices={[
                { value: 'random', ...f.pickOrderCards.random, art: 'seatsRandom' },
                { value: 'manual', ...f.pickOrderCards.manual, art: 'seatsManual' },
              ]}
            />
          </Section>
        </>
      )}
      {!milty && (
        <>
          <Section title={f.layout.label} cards>
            <LayoutSection
              players={values.players.length}
              expansions={expansions}
              layout={values.layout}
              onChange={(layout) => {
                setSettled({ slug: layout.slug, players: values.players.length })
                set({ layout, layoutChanged: true })
              }}
              full={full}
              moved={movedLayout(settled, values.layout, values.players.length, values.expansionIds)}
              error={errors.layout && layoutError(values)}
            />
          </Section>
          <Section title={f.systems} cards>
            <ChoiceCards
              label={f.systems}
              value={values.systemMode}
              onChange={(systemMode) => set({ systemMode })}
              choices={[
                {
                  value: 'players',
                  ...c.map.players,
                  text: placed,
                  art: 'mapPlayers',
                  settings: <SmallChoice label={f.hands.label} value={values.handMode} onChange={(handMode) => set({ handMode })} choices={[{ value: 'kept', ...f.hands.kept }, { value: 'passed', ...f.hands.passed }]} />,
                },
                { value: 'table', ...c.map.table, art: 'mapTable' },
                {
                  value: 'organiser',
                  ...c.map.organiser,
                  art: 'mapOrganiser',
                  settings: <SmallChoice label={f.visibility.label} value={values.mapVisibility} onChange={(mapVisibility) => set({ mapVisibility })} choices={[{ value: 'start', ...visible.start }, { value: 'factions', ...visible.factions }]} />,
                },
              ]}
            />
          </Section>
          {twilight && referenceSection}
          {!twilight && (
            <>
              <Section title={f.factions} cards>
                <ChoiceCards
                  label={f.factions}
                  value={values.method}
                  onChange={(method) => set({ method })}
                  choices={[
                    {
                      value: 'dealt_sets',
                      ...c.factions.dealt_sets,
                      art: 'selection',
                      settings: (
                        <>
                          <TextField
                            size="small"
                            type="number"
                            fullWidth
                            label={f.perPlayer}
                            value={setSizeFor(values, catalogue)}
                            onChange={(event) => set({ setSize: Number(event.target.value) })}
                            error={!!errors.setSize}
                            helperText={errors.setSize ?? (max >= 2 ? f.errors.perPlayer(max) : undefined)}
                            sx={{ mb: 1 }}
                          />
                          <FormControlLabel
                            control={<Checkbox size="small" checked={values.setsVisible} onChange={(event) => set({ setsVisible: event.target.checked })} />}
                            label={<Typography variant="body2">{f.othersVisible}</Typography>}
                          />
                        </>
                      ),
                    },
                    { value: 'ban_rank', ...c.factions.ban_rank, art: 'banRank' },
                    { value: 'assigned', ...c.factions.assigned, art: 'assigned' },
                  ]}
                />
              </Section>
              <Section title={f.seats} help={f.seatsHelp}>
                <ChoiceCards
                  label={f.seats}
                  value={values.seatMode}
                  onChange={(seatMode) => set({ seatMode })}
                  choices={[
                    { value: 'random', ...c.seats.random, art: 'seatsRandom' },
                    { value: 'manual', ...c.seats.manual, art: 'seatsManual' },
                  ]}
                />
              </Section>
              <Section title={f.speaker} cards>
                <ChoiceCards
                  label={f.speaker}
                  value={speakerFor(values)}
                  onChange={(speakerMode) => set({ speakerMode })}
                  choices={[
                    ...(values.method === 'ban_rank' ? [{ value: 'draft', ...c.speaker.draft, art: 'speakerDraft' } satisfies Choice<SpeakerMode>] : []),
                    { value: 'random', ...c.speaker.random, art: 'speakerRandom' },
                    { value: 'organiser', ...c.speaker.organiser, art: 'speakerOrganiser' },
                    ...(values.systemMode === 'players' ? [] : [{ value: 'table', ...c.speaker.table, art: 'speakerTable' } satisfies Choice<SpeakerMode>]),
                  ]}
                />
              </Section>
            </>
          )}
        </>
      )}
      {!twilight && (
        <Section title={f.colours} cards>
          <ChoiceCards
            label={f.colours}
            value={milty && values.colourMode === 'players' ? 'faction' : colourFor(values)}
            onChange={(colourMode) => set({ colourMode })}
            choices={[
              { value: 'faction', ...c.colours.faction, art: 'coloursFaction' },
              ...(milty ? [{ value: 'players', ...c.colours.players, art: 'coloursPlayers', comingLater: true } satisfies Choice<ColourMode>] : values.method === 'assigned' ? [] : [{ value: 'players', ...c.colours.players, art: 'coloursPlayers' } satisfies Choice<ColourMode>]),
              { value: 'random', ...c.colours.random, art: 'coloursRandom' },
            ]}
          />
        </Section>
      )}
      {refused && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {refused}
        </Alert>
      )}
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1.5, pt: 2.5, borderTop: 1, borderColor: 'divider' }}>
        <Button type="submit" variant="contained" size="large" disabled={submit.isPending}>
          {submitLabel}
        </Button>
        {!milty && (
          <Button variant="outlined" size="large" disabled={submit.isPending} onClick={() => onSubmit('map')}>
            {f.editMap(isNew, full)}
          </Button>
        )}
        <Button size="large" component={RouterLink} to={cancelTo}>
          {f.cancel}
        </Button>
      </Stack>
    </Box>
  )
}

export function NewGame() {
  const { known, signedIn, name, error, retry } = useOrganiser()
  const client = useQueryClient()
  const { data: catalogue } = useCatalogue()
  if (known && !signedIn) return <Navigate to="/" replace />
  const save = async (values: FormValues, then: Destination) => {
    const json = {
      ...toBody(values, catalogue),
      playerNames: values.players.map((p, index) => playerName(p.name, index)),
    }
    const { id } = await answer<{ id: string }>(api.games.$post({ json }))
    await client.invalidateQueries({ queryKey: keys.games })
    return addressOf(id, then)
  }
  return (
    <Layout width="md">
      {!known ? (
        error ? (
          <Failed error={error} retry={retry} />
        ) : (
          <LoadingCards />
        )
      ) : (
        <Form heading={f.newTitle} initial={{ ...blank, players: [newRow(null, name), newRow(), newRow()] }} submitLabel={f.create} cancelTo="/games" save={save} isNew />
      )}
    </Layout>
  )
}

export function EditGame() {
  const gameId = useParams().gameId!
  const game = useGame(gameId)
  const { known, signedIn, error: meError, retry } = useOrganiser()
  const change = useChange(gameId)
  const { data: catalogue } = useCatalogue()
  const [conflict, setConflict] = useState<{ message: string; count: number } | null>(null)
  const back = `/game/${gameId}`
  if (known && !signedIn) return <Navigate to="/" replace />
  const save = async (values: FormValues, then: Destination) => {
    const json = {
      ...toBody(values, catalogue),
      players: values.players.map((p, index) => ({ id: p.id, name: playerName(p.name, index) })),
    }
    await change.mutateAsync(() => answer<GameView>(api.games[':gameId'].$put({ param: { gameId }, json })))
    return addressOf(gameId, then)
  }
  const onConflict = async (message: string) => {
    await game.refetch({ cancelRefetch: false })
    setConflict((now) => ({ message, count: (now?.count ?? 0) + 1 }))
  }
  const data = game.data
  const closed = (text: string) => (
    <>
      <Typography sx={{ mb: 2 }}>{text}</Typography>
      <Button variant="outlined" component={RouterLink} to={back}>
        {f.back}
      </Button>
    </>
  )
  return (
    <Layout width="md">
      {!known && meError ? (
        <Failed error={meError} retry={retry} />
      ) : !data ? (
        game.error ? (
          <Failed error={game.error} retry={() => game.refetch()} />
        ) : (
          <LoadingCards />
        )
      ) : !data.isOrganiser ? (
        closed(f.onlyOrganiser)
      ) : data.stage !== 'setting_up' ? (
        closed(data.setup === 'milty' ? f.closed.milty : data.mode === 'twilight' ? f.closed.twilight : f.closed.standard)
      ) : (
        <Form
          key={conflict?.count ?? 0}
          heading={f.editTitle}
          initial={fromGame(data)}
          submitLabel={f.save}
          cancelTo={back}
          save={save}
          notice={conflict?.message ?? null}
          onConflict={onConflict}
        />
      )}
    </Layout>
  )
}
