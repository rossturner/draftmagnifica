import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormHelperText,
  IconButton,
  InputLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Select,
  Stack,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { Navigate, Link as RouterLink, useNavigate, useParams } from 'react-router'
import type { GameView } from '../../worker/draft/view.ts'
import { ApiError, answer, api } from '../api.ts'
import { Layout } from '../components/Layout.tsx'
import { Failed, LoadingCards } from '../components/Loading.tsx'
import { copy } from '../copy.ts'
import { useChange } from '../game/useChange.ts'
import { keys, useCatalogue, useGame, useMe } from '../queries.ts'
import { blank, check, type FormErrors, type FormValues, fromGame, maxDealt, newRow, playerName, toBody } from './gameForm.ts'

const f = copy.form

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

function Section({ title, help, children }: { title: string; help?: string; children: ReactNode }) {
  return (
    <Box component="section" sx={{ py: 2.5, borderTop: 1, borderColor: 'divider' }}>
      <Typography variant="h6" component="h2">
        {title}
      </Typography>
      {help && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          {help}
        </Typography>
      )}
      {children}
    </Box>
  )
}

function Choices<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: T
  onChange: (value: T) => void
  options: [value: T, label: string, help?: string][]
}) {
  return (
    <RadioGroup aria-label={label} value={value} onChange={(event) => onChange(event.target.value as T)}>
      {options.map(([option, text, help]) => (
        <FormControlLabel
          key={option}
          value={option}
          control={<Radio />}
          sx={{ alignItems: 'flex-start', mb: 0.5 }}
          label={
            <Box sx={{ pt: 1 }}>
              <Typography>{text}</Typography>
              {help && (
                <Typography variant="body2" color="text.secondary">
                  {help}
                </Typography>
              )}
            </Box>
          }
        />
      ))}
    </RadioGroup>
  )
}

function Form({
  heading,
  initial,
  submitLabel,
  cancelTo,
  save,
  notice = null,
  onConflict,
}: {
  heading: string
  initial: FormValues
  submitLabel: string
  cancelTo: string
  save: (values: FormValues) => Promise<string>
  notice?: string | null
  onConflict?: (message: string) => void
}) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<FormErrors>({})
  const [refused, setRefused] = useState<string | null>(notice)
  const { data: catalogue } = useCatalogue()
  const navigate = useNavigate()
  const set = (changes: Partial<FormValues>) => setValues((now) => ({ ...now, ...changes }))
  const submit = useMutation({
    mutationFn: save,
    onSuccess: (path) => navigate(path),
    onError: (error) => {
      if (onConflict && error instanceof ApiError && error.status === 409) return onConflict(error.message)
      const field = error instanceof ApiError ? error.field : undefined
      const shown = field === 'plannedDate' ? values.dateKind !== 'none' : field === 'title' || field === 'note'
      if (field === 'setSize' && values.method === 'dealt_sets') setErrors({ setSize: error.message })
      else if (shown) setErrors({ [field as 'title']: error.message })
      else if (field === 'players' || field === 'playerNames') setErrors({ players: error.message })
      else setRefused(error.message)
    },
  })
  const hand = values.method === 'dealt_sets'
  const toggleExpansion = (id: string) => {
    const on = values.expansionIds.includes(id)
    const needing = (e: string) => catalogue?.expansions.find((x) => x.id === e)?.requiresId === id
    const next = on ? values.expansionIds.filter((e) => e !== id && !needing(e)) : [...values.expansionIds, id]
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
  const removePlayer = (index: number) => {
    const at = values.organiserIndex
    const players = values.players.filter((_, i) => i !== index)
    set({
      players,
      organiserIndex: at === null || at === index || players.length === 0 ? null : at > index ? at - 1 : at,
    })
    setErrors((now) => ({ ...now, players: undefined }))
  }
  const onSubmit = () => {
    const found = check(values, catalogue)
    setErrors(found)
    setRefused(null)
    if (Object.keys(found).length === 0) submit.mutate(values)
  }
  return (
    <Box component="form" noValidate onSubmit={(event) => (event.preventDefault(), onSubmit())}>
      <Typography variant="h4" component="h1">
        {heading}
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        {f.intro}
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
        <ToggleButtonGroup
          exclusive
          size="small"
          value={values.dateKind}
          onChange={(_, kind) => kind && set({ dateKind: kind })}
          sx={{ mb: 2, display: 'flex' }}
        >
          <ToggleButton value="day">{f.exactDate}</ToggleButton>
          <ToggleButton value="month">{f.monthOnly}</ToggleButton>
          <ToggleButton value="none">{f.notDecided}</ToggleButton>
        </ToggleButtonGroup>
        {values.dateKind === 'day' && (
          <TextField
            label={f.date}
            type="date"
            value={values.day}
            onChange={(event) => set({ day: event.target.value })}
            error={!!errors.plannedDate}
            helperText={errors.plannedDate}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        )}
        {values.dateKind === 'month' && (
          <TextField
            label={f.month}
            type="month"
            placeholder={f.monthPlaceholder}
            value={values.month}
            onChange={(event) => set({ month: event.target.value })}
            error={!!errors.plannedDate}
            helperText={errors.plannedDate ?? f.monthHint}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        )}
      </Section>
      <Section title={f.note} help={f.noteHelp}>
        <TextField
          fullWidth
          multiline
          minRows={3}
          value={values.note}
          onChange={(event) => set({ note: event.target.value })}
          error={!!errors.note}
          helperText={errors.note}
          slotProps={{ htmlInput: { 'aria-label': f.note } }}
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
                label={expansion.name + (expansion.id === 'ds' ? f.fanExpansion : '')}
              />
            ))}
        </FormGroup>
      </Section>
      <Section title={f.players} help={f.playersHelp}>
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
                onClick={() => removePlayer(index)}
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
        <Button
          sx={{ mt: 1.5 }}
          onClick={() => {
            set({ players: [...values.players, newRow()] })
            setErrors((now) => ({ ...now, players: undefined }))
          }}
        >
          {f.addPlayer}
        </Button>
        <Stack direction="row" spacing={2} sx={{ mt: 1, alignItems: 'center', flexWrap: 'wrap' }}>
          <FormControlLabel
            control={
              <Checkbox
                checked={values.organiserIndex !== null}
                disabled={values.players.length === 0}
                onChange={(event) => set({ organiserIndex: event.target.checked ? 0 : null })}
              />
            }
            label={f.playing}
          />
          {values.organiserIndex !== null && (
            <FormControl size="small" sx={{ minWidth: 200 }}>
              <InputLabel id="playing-as">{f.playingAs}</InputLabel>
              <Select
                labelId="playing-as"
                label={f.playingAs}
                value={Math.min(values.organiserIndex, values.players.length - 1)}
                onChange={(event) => set({ organiserIndex: Number(event.target.value) })}
              >
                {values.players.map((player, index) => (
                  <MenuItem key={index} value={index}>
                    {f.playerOption(index + 1, player.name.trim())}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}
        </Stack>
      </Section>
      <Section title={f.factions} help={f.factionsHelp}>
        <Choices
          label={f.factions}
          value={values.method}
          onChange={(method) => set({ method, speakerMode: method === 'dealt_sets' && values.speakerMode === 'draft' ? 'random' : values.speakerMode })}
          options={[
            ['ban_rank', f.banRank, f.banRankHelp],
            ['dealt_sets', f.hand, f.handHelp],
          ]}
        />
        {hand && (
          <Box sx={{ ml: 4, mt: 1 }}>
            <TextField
              size="small"
              type="number"
              label={f.dealt}
              value={values.setSize}
              onChange={(event) => set({ setSize: Number(event.target.value) })}
              error={!!errors.setSize}
              helperText={errors.setSize ?? (catalogue ? f.errors.dealt(maxDealt(values, catalogue)) : undefined)}
              sx={{ width: 260, mb: 1 }}
            />
            <FormControlLabel
              sx={{ display: 'flex' }}
              control={<Switch checked={values.setsVisible} onChange={(event) => set({ setsVisible: event.target.checked })} />}
              label={f.handsVisible}
            />
          </Box>
        )}
      </Section>
      <Section title={f.seats}>
        <Choices
          label={f.seats}
          value={values.seatMode}
          onChange={(seatMode) => set({ seatMode })}
          options={[
            ['random', f.seatsRandom],
            ['manual', f.seatsManual],
          ]}
        />
      </Section>
      <Section title={f.speaker}>
        <Choices
          label={f.speaker}
          value={values.speakerMode}
          onChange={(speakerMode) => set({ speakerMode })}
          options={[
            ...(hand ? [] : [['draft', f.speakerDraft, f.speakerDraftHelp] as ['draft', string, string]]),
            ['random', f.speakerRandom],
            ['organiser', f.speakerOrganiser],
            ['table', f.speakerTable],
          ]}
        />
      </Section>
      <Section title={f.colours}>
        <Choices
          label={f.colours}
          value={values.colourMode}
          onChange={(colourMode) => set({ colourMode })}
          options={[
            ['faction', f.coloursFaction, f.coloursFactionHelp],
            ['players', f.coloursPlayers, f.coloursPlayersHelp],
            ['random', f.coloursRandom],
          ]}
        />
      </Section>
      {refused && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {refused}
        </Alert>
      )}
      <Stack direction="row" spacing={1.5} sx={{ pt: 2.5, borderTop: 1, borderColor: 'divider' }}>
        <Button type="submit" variant="contained" size="large" disabled={submit.isPending}>
          {submitLabel}
        </Button>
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
  if (known && !signedIn) return <Navigate to="/" replace />
  const save = async (values: FormValues) => {
    const json = {
      ...toBody(values),
      playerNames: values.players.map((p, index) => playerName(p.name, index)),
      organiserSeat: values.organiserIndex === null ? null : values.organiserIndex + 1,
    }
    const { id } = await answer<{ id: string }>(api.games.$post({ json }))
    await client.invalidateQueries({ queryKey: keys.games })
    return `/game/${id}`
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
        <Form heading={f.newTitle} initial={{ ...blank, players: [newRow(null, name), newRow(), newRow()] }} submitLabel={f.create} cancelTo="/games" save={save} />
      )}
    </Layout>
  )
}

export function EditGame() {
  const gameId = useParams().gameId!
  const game = useGame(gameId)
  const { known, signedIn, error: meError, retry } = useOrganiser()
  const change = useChange(gameId)
  const [conflict, setConflict] = useState<{ message: string; count: number } | null>(null)
  const back = `/game/${gameId}`
  if (known && !signedIn) return <Navigate to="/" replace />
  const save = async (values: FormValues) => {
    const json = {
      ...toBody(values),
      players: values.players.map((p, index) => ({ id: p.id, name: playerName(p.name, index) })),
      organiserPlayerIndex: values.organiserIndex,
    }
    await change.mutateAsync(() => answer<GameView>(api.games[':gameId'].$put({ param: { gameId }, json })))
    return back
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
        closed(f.closed)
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
