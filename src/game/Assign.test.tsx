import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { keys, useGame } from '../queries.ts'
import { organiser, player, view } from '../test/fixtures.ts'
import { refuse, renderAt, renderUi, type Served } from '../test/render.tsx'
import { Assign } from './Assign.tsx'
import { useChange } from './useChange.ts'

function Assigning() {
  const { data } = useGame('g1')
  const change = useChange('g1')
  return data ? <Assign game={data} change={change} /> : null
}

const held = (factionId: string, colourId: string | null = null) => ({ factionId, colourId, kingId: null, homeId: null, rankReceived: null, drawPosition: null, priorityPosition: null, byOrganiser: true })
const assigning = (results: (ReturnType<typeof held> | null)[] = [null, held('nekro-virus'), null], changes = {}) =>
  view({
    method: 'assigned',
    speakerMode: 'table',
    seatMode: 'manual',
    stage: 'picking',
    isOrganiser: true,
    factionIds: ['arborec', 'nekro-virus', 'winnu', 'empyrean'],
    players: ['Hannah', 'Marcus', 'Priya'].map((name, i) => player(`p${i + 1}`, name, { seat: i + 1, submitted: !!results[i], submittedByOrganiser: !!results[i], result: results[i] ?? null })),
    ...changes,
  })
const serving = (game = assigning(), more: Served = {}): Served => ({ ...organiser, 'GET /api/games/g1': game, 'GET /api/games/g1/links': { links: [] }, ...more })
const sent = (calls: { method: string; path: string; body: unknown }[], method: string, path: string) => calls.filter((call) => call.method === method && call.path === path)
const puts = (calls: { method: string; path: string; body: unknown }[]) =>
  calls.filter((call) => call.method === 'PUT').map((call) => [call.path.split('/')[5], (call.body as { factionId: string | null }).factionId])
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const hold = (result: unknown) => {
  let release: () => void = () => {}
  const held = new Promise((resolve) => (release = () => resolve(result)))
  return { answer: () => held, release: () => release() }
}
const select = (name: string) => screen.getByRole('combobox', { name: `Faction for ${name}`, hidden: true })
const confirmButton = () => screen.getByRole('button', { name: 'Confirm the factions' })
const choose = async (user: ReturnType<typeof renderAt>['user'], name: string, faction: string) => {
  await user.click(await screen.findByRole('combobox', { name: `Faction for ${name}` }))
  await user.click(screen.getByRole('option', { name: faction }))
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
}
const confirmAll = async (user: ReturnType<typeof renderAt>['user']) => {
  await screen.findByText('Every player has a faction.')
  await user.click(confirmButton())
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Confirm the factions' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}

describe('assigning factions', () => {
  it('lets the organiser give a player a faction nobody else holds', async () => {
    const after = assigning([held('arborec'), held('nekro-virus'), null])
    const { user, calls } = renderUi(<Assigning />, serving(assigning(), { 'PUT /api/games/g1/players/p1/faction': after }))
    await user.click(await screen.findByRole('combobox', { name: 'Faction for Hannah' }))
    const options = within(screen.getByRole('listbox')).getAllByRole('option').map((option) => option.textContent)
    expect(options).toEqual(['Not assigned yet', 'Arborec', 'Empyrean', 'Winnu'])
    await user.click(screen.getByRole('option', { name: 'Arborec' }))
    await waitFor(() => expect(sent(calls, 'PUT', '/api/games/g1/players/p1/faction')[0]!.body).toEqual({ factionId: 'arborec' }))
    expect(await screen.findByText('1 player still needs a faction.')).toBeTruthy()
  })

  it('keeps focus on the control after a faction is chosen by keyboard', async () => {
    const after = assigning([held('arborec'), held('nekro-virus'), null])
    let release: () => void = () => {}
    const slow = () => new Promise((resolve) => (release = () => resolve(after)))
    const { user, calls } = renderUi(<Assigning />, serving(assigning(), { 'PUT /api/games/g1/players/p1/faction': slow }))
    const select = await screen.findByRole('combobox', { name: 'Faction for Hannah' })
    select.focus()
    await user.keyboard('{Enter}')
    await user.keyboard('{ArrowDown}{Enter}')
    await waitFor(() => expect(sent(calls, 'PUT', '/api/games/g1/players/p1/faction')).toHaveLength(1))
    expect(screen.getByRole('button', { name: 'Confirm the factions' })).toHaveProperty('disabled', true)
    expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'Faction for Hannah' }))
    release()
    expect(await screen.findByText('1 player still needs a faction.')).toBeTruthy()
  })

  it('keeps and sends in order the factions chosen while another is saving', async () => {
    const first = hold(assigning([held('arborec'), held('nekro-virus'), null]))
    const { user, calls } = renderUi(<Assigning />, serving(assigning(), {
        'PUT /api/games/g1/players/p1/faction': first.answer,
        'PUT /api/games/g1/players/p3/faction': assigning([held('arborec'), held('nekro-virus'), held('winnu')]),
      }),
    )
    await choose(user, 'Hannah', 'Arborec')
    await user.click(select('Priya'))
    expect(within(screen.getByRole('listbox')).getAllByRole('option').map((option) => option.textContent)).toEqual(['Not assigned yet', 'Empyrean', 'Winnu'])
    await user.click(screen.getByRole('option', { name: 'Winnu' }))
    expect(select('Hannah').textContent).toBe('Arborec')
    expect(select('Priya').textContent).toBe('Winnu')
    await waitFor(() => expect(document.activeElement).toBe(select('Priya')))
    expect(screen.getByText('Every player has a faction.')).toBeTruthy()
    expect(confirmButton()).toHaveProperty('disabled', true)
    expect(puts(calls)).toEqual([['p1', 'arborec']])
    first.release()
    await waitFor(() => expect(confirmButton()).toHaveProperty('disabled', false))
    expect(puts(calls)).toEqual([['p1', 'arborec'], ['p3', 'winnu']])
    expect(select('Hannah').textContent).toBe('Arborec')
    expect(select('Priya').textContent).toBe('Winnu')
  })

  it('sends only the latest of the choices waiting for one player', async () => {
    const first = hold(assigning([held('arborec'), held('nekro-virus'), null]))
    const { user, calls } = renderUi(<Assigning />, serving(assigning(), {
        'PUT /api/games/g1/players/p1/faction': first.answer,
        'PUT /api/games/g1/players/p3/faction': assigning([held('arborec'), held('nekro-virus'), held('empyrean')]),
      }),
    )
    await choose(user, 'Hannah', 'Arborec')
    await choose(user, 'Priya', 'Winnu')
    await choose(user, 'Priya', 'Empyrean')
    expect(select('Priya').textContent).toBe('Empyrean')
    first.release()
    await waitFor(() => expect(confirmButton()).toHaveProperty('disabled', false))
    expect(puts(calls)).toEqual([['p1', 'arborec'], ['p3', 'empyrean']])
  })

  it('sends a second choice for the player whose first choice is saving', async () => {
    const first = hold(assigning([held('arborec'), held('nekro-virus'), null]))
    const answers = [first.answer, () => assigning([held('winnu'), held('nekro-virus'), null])]
    const { user, calls } = renderUi(<Assigning />, serving(assigning(), { 'PUT /api/games/g1/players/p1/faction': () => answers.shift()!() }))
    await choose(user, 'Hannah', 'Arborec')
    await choose(user, 'Hannah', 'Winnu')
    first.release()
    await waitFor(() => expect(puts(calls)).toEqual([['p1', 'arborec'], ['p1', 'winnu']]))
    expect(select('Hannah').textContent).toBe('Winnu')
  })

  it('keeps a refusal in view while the later choices are sent, until the next choice', async () => {
    let game = assigning()
    const refusal = hold(refuse(409, 'Another player has that faction.'))
    const { user, calls } = renderUi(<Assigning />, {
      ...serving(),
      'GET /api/games/g1': async () => {
        const read = game
        await pause(30)
        return read
      },
      'PUT /api/games/g1/players/p1/faction': refusal.answer,
      'PUT /api/games/g1/players/p3/faction': () => (game = assigning([null, held('nekro-virus'), held('winnu')])),
      'PUT /api/games/g1/players/p2/faction': () => (game = assigning([null, null, held('winnu')])),
    })
    await choose(user, 'Hannah', 'Arborec')
    await choose(user, 'Priya', 'Winnu')
    refusal.release()
    await waitFor(() => expect(puts(calls)).toEqual([['p1', 'arborec'], ['p3', 'winnu']]))
    await act(() => pause(60))
    expect(screen.getByText('Another player has that faction.')).toBeTruthy()
    expect(select('Hannah').textContent).toBe('\u200b')
    expect(select('Priya').textContent).toBe('Winnu')
    expect(screen.getByText('1 player still needs a faction.')).toBeTruthy()
    await choose(user, 'Marcus', 'Not assigned yet')
    expect(screen.queryByText('Another player has that faction.')).toBeNull()
    expect(await screen.findByText('2 players still need a faction.')).toBeTruthy()
  })

  it('never shows the old faction between saving a choice and showing the saved game', async () => {
    const first = hold(assigning([held('arborec'), held('nekro-virus'), null]))
    const { user } = renderUi(<Assigning />, serving(assigning(), { 'PUT /api/games/g1/players/p1/faction': first.answer }))
    await choose(user, 'Hannah', 'Arborec')
    const seen = new Set<string | null>()
    const watcher = new MutationObserver(() => seen.add(select('Hannah').textContent))
    watcher.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true })
    first.release()
    let over = false
    void pause(60).then(() => (over = true))
    await waitFor(() => expect(over).toBe(true))
    watcher.disconnect()
    expect([...seen]).toEqual(['Arborec'])
  })

  it('still sends the waiting choices when the organiser leaves the page', async () => {
    const first = hold(assigning([held('arborec'), held('nekro-virus'), null]))
    const { user, calls, navigate } = renderAt(
      '/game/g1',
      serving(assigning(), {
        'PUT /api/games/g1/players/p1/faction': first.answer,
        'PUT /api/games/g1/players/p3/faction': assigning([held('arborec'), held('nekro-virus'), held('winnu')]),
      }),
    )
    await choose(user, 'Hannah', 'Arborec')
    await choose(user, 'Priya', 'Winnu')
    navigate('/privacy')
    expect(screen.queryByRole('combobox')).toBeNull()
    first.release()
    await waitFor(() => expect(puts(calls)).toEqual([['p1', 'arborec'], ['p3', 'winnu']]))
  })

  it('takes no choices while the factions are being confirmed, and takes them again after a refusal', async () => {
    const all = [held('arborec'), held('nekro-virus'), held('winnu')]
    const confirmation = hold(refuse(409, 'Someone else changed the game. Try again.'))
    const { user, calls } = renderUi(<Assigning />, serving(assigning(all), {
        'POST /api/games/g1/confirm': confirmation.answer,
        'PUT /api/games/g1/players/p3/faction': assigning([all[0]!, all[1]!, held('empyrean')]),
      }),
    )
    await confirmAll(user)
    await waitFor(() => expect(sent(calls, 'POST', '/api/games/g1/confirm')).toHaveLength(1))
    for (const name of ['Hannah', 'Marcus', 'Priya']) expect(select(name).getAttribute('aria-disabled')).toBe('true')
    expect(confirmButton()).toHaveProperty('disabled', true)
    confirmation.release()
    expect(await screen.findByText('Someone else changed the game. Try again.')).toBeTruthy()
    await waitFor(() => expect(select('Priya').getAttribute('aria-disabled')).toBeNull())
    await choose(user, 'Priya', 'Empyrean')
    await waitFor(() => expect(puts(calls)).toEqual([['p3', 'empyrean']]))
    expect(select('Priya').textContent).toBe('Empyrean')
    expect(screen.queryByText('Someone else changed the game. Try again.')).toBeNull()
  })

  it('waits for the game to be read again before sending a choice made after a refused confirmation', async () => {
    const all = [held('arborec'), held('nekro-virus'), held('winnu')]
    const reading = hold(assigning(all))
    const reads = [() => assigning(all), reading.answer]
    const { user, calls } = renderUi(<Assigning />, {
      ...serving(),
      'GET /api/games/g1': () => reads.shift()!(),
      'POST /api/games/g1/confirm': refuse(409, 'Someone else changed the game. Try again.'),
      'PUT /api/games/g1/players/p3/faction': assigning([all[0]!, all[1]!, held('empyrean')]),
    })
    await confirmAll(user)
    await screen.findByText('Someone else changed the game. Try again.')
    await choose(user, 'Priya', 'Empyrean')
    expect(select('Priya').textContent).toBe('Empyrean')
    expect(puts(calls)).toEqual([])
    reading.release()
    await waitFor(() => expect(confirmButton()).toHaveProperty('disabled', false))
    expect(puts(calls)).toEqual([['p3', 'empyrean']])
    expect(select('Priya').textContent).toBe('Empyrean')
  })

  it('knows the waiting choices when the organiser leaves the page and returns', async () => {
    let game = assigning()
    const first = hold(assigning([held('arborec'), held('nekro-virus'), null]))
    const { user, calls, client, navigate } = renderAt('/game/g1', {
      ...serving(),
      'GET /api/games': { games: [] },
      'GET /api/games/g1': () => game,
      'PUT /api/games/g1/players/p1/faction': first.answer,
      'PUT /api/games/g1/players/p3/faction': () => (game = assigning([held('arborec'), held('nekro-virus'), held('empyrean')])),
    })
    await choose(user, 'Hannah', 'Arborec')
    await choose(user, 'Priya', 'Winnu')
    navigate('/games')
    expect(screen.queryByRole('combobox')).toBeNull()
    navigate('/game/g1')
    await screen.findByRole('combobox', { name: 'Faction for Hannah' })
    expect(select('Hannah').textContent).toBe('Arborec')
    expect(select('Priya').textContent).toBe('Winnu')
    expect(confirmButton()).toHaveProperty('disabled', true)
    await choose(user, 'Priya', 'Empyrean')
    expect(puts(calls)).toEqual([['p1', 'arborec']])
    expect(client.getQueryData(keys.assigning('g1'))).toBeTruthy()
    first.release()
    await waitFor(() => expect(confirmButton()).toHaveProperty('disabled', false))
    expect(puts(calls)).toEqual([['p1', 'arborec'], ['p3', 'empyrean']])
    expect(select('Hannah').textContent).toBe('Arborec')
    expect(select('Priya').textContent).toBe('Empyrean')
    expect(client.getQueryData(keys.assigning('g1'))).toBeUndefined()
  })

  it('asks before confirming, then sends the confirmation', async () => {
    const all = assigning([held('arborec'), held('nekro-virus'), held('winnu')])
    const ready = { ...all, stage: 'ready' as const, players: all.players.map((p, i) => ({ ...p, result: held(p.result!.factionId!, ['green', 'red', 'orange'][i]!) })) }
    const { user, calls } = renderAt('/game/g1', serving(all, { 'POST /api/games/g1/confirm': ready }))
    expect(await screen.findByText('Every player has a faction.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Confirm the factions' }))
    const dialog = await screen.findByRole('dialog', { name: 'Confirm the factions?' })
    expect(within(dialog).getByText('Colours are given out and the game is ready to play. After this, changing a faction means restarting the draft.')).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Confirm the factions' }))
    await waitFor(() => expect(sent(calls, 'POST', '/api/games/g1/confirm')).toHaveLength(1))
    expect((await screen.findAllByText('Ready to play')).length).toBeGreaterThan(0)
    expect(screen.queryByRole('combobox')).toBeNull()
  })
})
