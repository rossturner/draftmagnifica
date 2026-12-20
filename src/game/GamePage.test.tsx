import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { boardBySlug } from '../../worker/map/boards.ts'
import { starting, startingLink, usualOptions, writeSaved } from '../../worker/map/link.ts'
import { keys } from '../queries.ts'
import { names, organiser, player, view } from '../test/fixtures.ts'
import { enter, refuse, reading, renderAt, type Served } from '../test/render.tsx'

const me = (playerId: string) => ({ playerId, ban: null, ranking: null, colourRanking: [], set: [], pick: null })
const asPlayer = view({ me: me('p1') })
const asOrganiser = view({ isOrganiser: true })
const links = { links: asOrganiser.players.map((p) => ({ playerId: p.id, url: `http://localhost/game/g1?key=key-${p.id}` })) }
const organising = (game = asOrganiser, more: Served = {}): Served => ({
  ...organiser,
  'GET /api/games/g1': game,
  'GET /api/games/g1/links': links,
  ...more,
})
const did = (calls: { method: string; path: string; body: unknown }[], method: string, path: string) =>
  calls.filter((call) => call.method === method && call.path === path)

const result = (factionId: string, colourId: string | null) => ({ factionId, colourId, rankReceived: null, drawPosition: null, priorityPosition: null, byOrganiser: true })

afterEach(() => vi.useRealTimers())

describe('opening a game', () => {
  it('enters with the key in the link, then takes the key out of the address', async () => {
    const { calls } = renderAt('/game/g1?key=secret', {
      'POST /api/games/g1/enter': { playerName: 'Hannah', asOrganiser: false, switched: false },
      'GET /api/games/g1': asPlayer,
    })
    expect(await screen.findByRole('heading', { level: 1, name: 'Solstice Showdown' })).toBeTruthy()
    expect(screen.getByTestId('where').textContent).toBe('/game/g1')
    expect(did(calls, 'POST', '/api/games/g1/enter')[0]!.body).toEqual({ key: 'secret' })
    expect(screen.getByText('Playing as Hannah')).toBeTruthy()
    expect(screen.queryByText(/You are now playing as/)).toBeNull()
  })

  it('says when a link no longer works, and still takes the key out of the address', async () => {
    renderAt('/game/g1?key=old', {
      'POST /api/games/g1/enter': refuse(403, 'This link no longer works. Ask the organiser for a new one.'),
    })
    expect(await screen.findByText('This link no longer works. Ask the organiser for a new one.')).toBeTruthy()
    expect(screen.getByTestId('where').textContent).toBe('/game/g1')
  })

  it('keeps the key and offers another try when entering fails for any other reason', async () => {
    let entries = 0
    const { user, calls } = renderAt('/game/g1?key=secret', {
      'POST /api/games/g1/enter': () =>
        ++entries === 1 ? refuse(500, 'Something went wrong.') : { playerName: 'Hannah', asOrganiser: false, switched: false },
      'GET /api/games/g1': asPlayer,
    })
    expect(await screen.findByText('Something went wrong.')).toBeTruthy()
    expect(screen.getByTestId('where').textContent).toBe('/game/g1?key=secret')
    expect(did(calls, 'GET', '/api/games/g1')).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Solstice Showdown' })).toBeTruthy()
    expect(did(calls, 'POST', '/api/games/g1/enter')).toHaveLength(2)
    expect(screen.getByTestId('where').textContent).toBe('/game/g1')
  })

  it('enters a second link opened in the same page', async () => {
    const { calls, navigate } = renderAt('/game/g1?key=a', {
      'POST /api/games/g1/enter': { playerName: 'Hannah', asOrganiser: false, switched: false },
      'GET /api/games/g1': asPlayer,
      'POST /api/games/g2/enter': { playerName: 'Marcus', asOrganiser: false, switched: false },
      'GET /api/games/g2': { ...view({ me: me('p2') }), id: 'g2', title: 'Second Game' },
    })
    await screen.findByRole('heading', { level: 1, name: 'Solstice Showdown' })
    await navigate('/game/g2?key=b')
    expect(await screen.findByRole('heading', { level: 1, name: 'Second Game' })).toBeTruthy()
    expect(did(calls, 'POST', '/api/games/g2/enter')[0]!.body).toEqual({ key: 'b' })
  })

  it('shows nothing of an earlier player’s game while a new link is entered', async () => {
    let finishEntering: (value: unknown) => void = () => {}
    let finishLoading: (value: unknown) => void = () => {}
    const { client } = renderAt('/game/g1?key=secret', {
      'POST /api/games/g1/enter': () => new Promise((resolve) => (finishEntering = resolve)),
      'GET /api/games/g1': () => new Promise((resolve) => (finishLoading = resolve)),
    })
    client.setQueryData(keys.game('g1'), view({ me: me('p1') }))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.queryByRole('heading', { level: 1, name: 'Solstice Showdown' })).toBeNull()
    finishEntering({ playerName: 'Marcus', asOrganiser: false, switched: true })
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/game/g1'))
    expect(screen.queryByRole('heading', { level: 1, name: 'Solstice Showdown' })).toBeNull()
    finishLoading(view({ me: me('p2') }))
    expect(await screen.findByText('Playing as Marcus')).toBeTruthy()
  })
})

describe('the top of the game page', () => {
  it('lets the organiser change the title, date and note at any stage', async () => {
    const started = { ...asOrganiser, stage: 'banning' as const, factionIds: ['arborec'] }
    const { user, calls } = renderAt('/game/g1', organising(started, { 'PUT /api/games/g1/details': { ...started, title: 'Renamed' } }))
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Title, date and note' }))
    await user.clear(dialog.getByLabelText('Title'))
    await enter(user, dialog.getByLabelText('Title'), 'Renamed')
    await enter(user, dialog.getByLabelText('Note for players'), 'Doors at 10.')
    await user.click(dialog.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Renamed' })).toBeTruthy()
    expect(did(calls, 'PUT', '/api/games/g1/details')[0]!.body).toEqual({
      title: 'Renamed',
      plannedDate: '2027-01-16',
      note: 'Doors at 10.',
    })
  })

  it('checks for updates only when asked', async () => {
    const { user, calls } = renderAt('/game/g1', { 'GET /api/games/g1': asPlayer })
    await screen.findByRole('heading', { level: 1, name: 'Solstice Showdown' })
    expect(screen.getByText(/^Updated at \d{2}:\d{2}$/)).toBeTruthy()
    expect(did(calls, 'GET', '/api/games/g1')).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Check for updates' }))
    await waitFor(() => expect(did(calls, 'GET', '/api/games/g1')).toHaveLength(2))
  })

  it('keeps the game on the page when a later fetch fails, and says so', async () => {
    let fetches = 0
    const { user } = renderAt('/game/g1', {
      'GET /api/games/g1': () => (++fetches === 1 ? asPlayer : refuse(500, 'Something went wrong.')),
    })
    await screen.findByRole('heading', { level: 1, name: 'Solstice Showdown' })
    await user.click(screen.getByRole('button', { name: 'Check for updates' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByText('Something went wrong.')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Solstice Showdown' })).toBeTruthy()
  })

  it('replaces the game with the message when a later fetch finds the link reset', async () => {
    let fetches = 0
    const { user } = renderAt('/game/g1', {
      'GET /api/games/g1': () => (++fetches === 1 ? asPlayer : refuse(403, 'Open your personal link to see this game.')),
    })
    await screen.findByRole('heading', { level: 1, name: 'Solstice Showdown' })
    await user.click(screen.getByRole('button', { name: 'Check for updates' }))
    expect(await screen.findByText('The organiser of the game has a link for each player.')).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 1, name: 'Solstice Showdown' })).toBeNull()
  })

  it('fetches again when the tab is returned to', async () => {
    const { calls } = renderAt('/game/g1', { 'GET /api/games/g1': asPlayer })
    await screen.findByRole('heading', { level: 1, name: 'Solstice Showdown' })
    window.dispatchEvent(new Event('visibilitychange'))
    document.dispatchEvent(new Event('visibilitychange'))
    await waitFor(() => expect(did(calls, 'GET', '/api/games/g1')).toHaveLength(2))
  })
})

describe('before the draft starts', () => {
  it('lets the organiser start the draft after confirming', async () => {
    const started = { ...asOrganiser, stage: 'banning' as const }
    const { user, calls } = renderAt('/game/g1', organising(asOrganiser, { 'POST /api/games/g1/start': started }))
    expect((await screen.findByRole('link', { name: 'Change the players and settings' })).getAttribute('href')).toBe('/game/g1/edit')
    await user.click(screen.getByRole('button', { name: 'Start the draft' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Start the draft?' }))
    expect(dialog.getByText(/Seats are drawn at random/)).toBeTruthy()
    await user.click(dialog.getByRole('button', { name: 'Start the draft' }))
    await waitFor(() => expect(did(calls, 'POST', '/api/games/g1/start')).toHaveLength(1))
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Change the players and settings' })).toBeNull())
    expect(screen.getByText('Draft under way')).toBeTruthy()
  })

  it('shows what the server says when a change is refused, and fetches the game again', async () => {
    const { user, calls } = renderAt(
      '/game/g1',
      organising(asOrganiser, { 'POST /api/games/g1/start': refuse(409, 'Someone else changed the game. Try again.') }),
    )
    await user.click(await screen.findByRole('button', { name: 'Start the draft' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Start the draft' }))
    expect(await screen.findByText('Someone else changed the game. Try again.')).toBeTruthy()
    await waitFor(() => expect(did(calls, 'GET', '/api/games/g1')).toHaveLength(2))
  })

  it('deletes the game only after the organiser types the confirmation, and returns to My games', async () => {
    const { user, calls } = renderAt('/game/g1', organising(asOrganiser, { 'DELETE /api/games/g1': { ok: true }, 'GET /api/games': { games: [] } }))
    await user.click(await screen.findByRole('button', { name: 'Delete this game' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Delete this game?' }))
    const confirm = dialog.getByRole('button', { name: 'Delete this game' }) as HTMLButtonElement
    expect(confirm.disabled).toBe(true)
    await enter(user, dialog.getByRole('textbox'), 'delete this')
    expect(confirm.disabled).toBe(true)
    await enter(user, dialog.getByRole('textbox'), ' game')
    await user.click(confirm)
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/games'))
    expect(did(calls, 'DELETE', '/api/games/g1')).toHaveLength(1)
  })
})

describe('players and links', () => {
  it('copies a player’s link and says how to act as a player', async () => {
    const { user } = renderAt('/game/g1', organising())
    const written = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: written }, configurable: true })
    const row = within(await screen.findByRole('listitem', { name: 'Marcus' }))
    await user.click(await row.findByRole('button', { name: 'Copy link' }))
    expect(written).toHaveBeenCalledWith('http://localhost/game/g1?key=key-p2')
    expect(await row.findByText('Copied')).toBeTruthy()
    expect(screen.getByText('To play in this game yourself, open your own link in this browser.')).toBeTruthy()
  })

  it('renames, replaces, resets and removes a player, each after its own dialog', async () => {
    const { user, calls } = renderAt(
      '/game/g1',
      organising(asOrganiser, {
        'PUT /api/games/g1/players/p2/name': asOrganiser,
        'POST /api/games/g1/players/p2/replace': asOrganiser,
        'POST /api/games/g1/players/p2/reset-link': asOrganiser,
        'DELETE /api/games/g1/players/p2': asOrganiser,
      }),
    )
    const choose = async (item: string) => {
      await user.click(within(await screen.findByRole('listitem', { name: 'Marcus' })).getByRole('button', { name: 'More for Marcus' }))
      await user.click(screen.getByRole('menuitem', { name: item }))
    }
    await choose('Rename')
    let dialog = within(screen.getByRole('dialog', { name: 'Rename Marcus' }))
    await user.clear(dialog.getByLabelText('Name'))
    await enter(user, dialog.getByLabelText('Name'), 'Marc')
    await user.click(dialog.getByRole('button', { name: 'Rename' }))
    await waitFor(() => expect(did(calls, 'PUT', '/api/games/g1/players/p2/name')[0]?.body).toEqual({ name: 'Marc' }))

    await choose('Replace')
    dialog = within(screen.getByRole('dialog', { name: 'Replace Marcus' }))
    expect(dialog.getByText('The new player takes the same place and keeps any choices already made and any faction assigned. Marcus’s current link stops working, and the new player gets a new link.')).toBeTruthy()
    await enter(user, dialog.getByLabelText('Name of the new player'), 'Olivia')
    await user.click(dialog.getByRole('button', { name: 'Replace' }))
    await waitFor(() => expect(did(calls, 'POST', '/api/games/g1/players/p2/replace')[0]?.body).toEqual({ name: 'Olivia' }))

    await choose('Reset link')
    dialog = within(screen.getByRole('dialog', { name: 'Reset the link for Marcus?' }))
    expect(dialog.getByText('Marcus’s current link stops working. Send them the new one.')).toBeTruthy()
    await user.click(dialog.getByRole('button', { name: 'Reset link' }))
    await waitFor(() => expect(did(calls, 'POST', '/api/games/g1/players/p2/reset-link')).toHaveLength(1))

    await choose('Remove')
    dialog = within(screen.getByRole('dialog', { name: 'Remove Marcus?' }))
    expect(dialog.getByText('Their link stops working.')).toBeTruthy()
    await user.click(dialog.getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(did(calls, 'DELETE', '/api/games/g1/players/p2')).toHaveLength(1))
  })

  it('says what removing a player does once the draft is under way', async () => {
    const ranking = view({
      isOrganiser: true,
      stage: 'ranking',
      speakerPlayerId: 'p2',
      players: asOrganiser.players.map((p, i) =>
        player(p.id, p.name, { seat: i + 1, submitted: i !== 1, ban: i === 1 ? { factionId: 'winnu', byOrganiser: false } : null }),
      ),
    })
    const { user } = renderAt('/game/g1', organising(ranking))
    await user.click(within(await screen.findByRole('listitem', { name: 'Marcus' })).getByRole('button', { name: 'More for Marcus' }))
    await user.click(screen.getByRole('menuitem', { name: 'Remove' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Remove Marcus?' }))
    for (const line of [
      'Their link stops working.',
      'The other players’ seats close up.',
      'The faction they banned stays banned.',
      'They are the only player still to finish this step, so the step finishes at once.',
      'They are the speaker, so a new speaker is worked out the same way among the remaining players.',
    ]) {
      expect(dialog.getByText(line)).toBeTruthy()
    }
  })

  it('adds a player, saying what joining late means', async () => {
    const ranking = { ...asOrganiser, stage: 'ranking' as const }
    const { user, calls } = renderAt('/game/g1', organising(ranking, { 'POST /api/games/g1/players': ranking }))
    await user.click(await screen.findByRole('button', { name: 'Add a player' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Add a player' }))
    expect(dialog.getByText('The bans have been revealed, so this player does not ban and is last in priority.')).toBeTruthy()
    await enter(user, dialog.getByLabelText('Name'), 'Olivia')
    await user.click(dialog.getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(did(calls, 'POST', '/api/games/g1/players')[0]?.body).toEqual({ name: 'Olivia' }))
  })

  it('restarts the draft only after the organiser types the confirmation', async () => {
    const banning = { ...asOrganiser, stage: 'banning' as const }
    const { user, calls } = renderAt('/game/g1', organising(banning, { 'POST /api/games/g1/restart': asOrganiser }))
    await user.click(await screen.findByRole('button', { name: 'Restart the draft' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Restart the draft?' }))
    const confirm = dialog.getByRole('button', { name: 'Restart the draft' }) as HTMLButtonElement
    expect(confirm.disabled).toBe(true)
    await enter(user, dialog.getByRole('textbox'), 'restart the draft')
    await user.click(confirm)
    await waitFor(() => expect(did(calls, 'POST', '/api/games/g1/restart')).toHaveLength(1))
    expect(await screen.findByRole('button', { name: 'Start the draft' })).toBeTruthy()
  })

  it.each([['before the draft starts', {}], ['before the first system is placed', { stage: 'ready', systemMode: 'players' }]] as const)('sets the seats %s when the organiser decides them', async (_, changes) => {
    const manual = view({ ...changes, isOrganiser: true, seatMode: 'manual', players: asOrganiser.players.slice(0, 3).map((p, i) => player(p.id, p.name, { seat: i + 1 })) })
    const { user, calls } = renderAt('/game/g1', organising(manual, { 'PUT /api/games/g1/seats': manual }))
    await user.click(await screen.findByRole('button', { name: 'Move Priya to an earlier seat' }))
    await user.click(screen.getByRole('button', { name: 'Save the seats' }))
    await waitFor(() => expect(did(calls, 'PUT', '/api/games/g1/seats')[0]?.body).toEqual({ playerIds: ['p1', 'p3', 'p2'] }))
  })

  it('chooses the speaker when the organiser decides it', async () => {
    const choosing = view({ isOrganiser: true, speakerMode: 'organiser' })
    const { user, calls } = renderAt('/game/g1', organising(choosing, { 'PUT /api/games/g1/speaker': { ...choosing, speakerPlayerId: 'p4' } }))
    expect((await screen.findByRole('combobox', { name: 'Speaker' })).textContent).toBe('Not chosen')
    await user.click(await screen.findByRole('combobox', { name: 'Speaker' }))
    expect(screen.getByRole('option', { name: 'Not chosen' }).getAttribute('aria-disabled')).toBe('true')
    await user.click(screen.getByRole('option', { name: 'Rachel' }))
    await waitFor(() => expect(did(calls, 'PUT', '/api/games/g1/speaker')[0]?.body).toEqual({ playerId: 'p4' }))
  })
})

describe('a game where the organiser assigns factions', () => {
  const three = (results: ReturnType<typeof result>[], changes: Partial<ReturnType<typeof view>> = {}) =>
    view({
      method: 'assigned',
      speakerMode: 'table',
      isOrganiser: true,
      players: ['Hannah', 'Marcus', 'Priya'].map((name, i) => player(`p${i + 1}`, name, { seat: i + 1, result: results[i] ?? null, submitted: !!results[i] })),
      ...changes,
    })

  describe('removing a player', () => {
    const line = 'Every other player has a confirmed faction, so the game is ready to play at once.'
    const removePriya = async (results: ReturnType<typeof result>[]) => {
      const { user } = renderAt('/game/g1', organising(three(results, { stage: 'picking' })))
      await user.click(within(await screen.findByRole('listitem', { name: 'Priya' })).getByRole('button', { name: 'More for Priya' }))
      await user.click(screen.getByRole('menuitem', { name: 'Remove' }))
      return within(screen.getByRole('dialog', { name: 'Remove Priya?' }))
    }

    it('says the game is ready when every other player is confirmed and this one is not', async () => {
      expect((await removePriya([result('arborec', 'green'), result('winnu', 'orange')])).getByText(line)).toBeTruthy()
    })
  })
})

describe('the map', () => {
  const start = starting(boardBySlug.get('6-standard')!)
  const link = writeSaved({ ...start, locked: [], options: usualOptions(start.map), map: { ...start.map, tiles: { '0,-1': '25' } } })
  const finished = (map: Partial<ReturnType<typeof view>['map']> = {}) =>
    view({
      stage: 'ready',
      systemMode: 'players',
      players: names.map((name, i) => player(`p${i + 1}`, name, { seat: i + 1, result: result(['arborec', 'winnu', 'nomad', 'empyrean', 'nekro-virus', 'argent-flight'][i]!, ['green', 'yellow', 'blue', 'purple', 'red', 'orange'][i]!) })),
      map: { link, layoutSlug: null, own: false, hidden: false, fits: true, ...map },
      build: {
        position: 1, total: 30, turn: { playerId: 'p3', extra: false, twice: false }, next: [], hand: null, passing: null, canUndo: false,
        placements: [{ key: '0,-1', tile: '25', playerId: 'p2', name: 'Marcus', automatic: false, byOrganiser: false, extra: false }],
      },
    })

  it('opens the map and shows who placed a system', async () => {
    const { user } = renderAt('/game/g1', { 'GET /api/games/g1': finished() })
    await user.click(await screen.findByRole('button', { name: 'Enlarge map' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(dialog.querySelector('[data-space="0,-1"]')!)
    expect(await within(dialog).findByText(reading('Placed by Marcus'))).toBeTruthy()
    expect(within(dialog).queryByText(/System 25/)).toBeNull()
  })

  it.each([['does not fit', { fits: false }], ['cannot be read', { link: '?spaces=nothing' }]])('shows the seating ring when the map %s', async (_, map) => {
    renderAt('/game/g1', { 'GET /api/games/g1': finished(map) })
    expect(within(await screen.findByRole('list', { name: 'Seats' })).getAllByRole('listitem')).toHaveLength(6)
    expect(screen.queryByRole('button', { name: 'Enlarge map' })).toBeNull()
  })
})

it('replaces a map that does not fit the players with a board layout', async () => {
  const game = view({ isOrganiser: true, players: view().players.slice(0, 5), map: { ...view().map, own: true, fits: false } })
  const fitting = { ...game, map: { ...view().map, link: startingLink(boardBySlug.get('5-standard')!), layoutSlug: '5-standard' } }
  const { user, calls } = renderAt('/game/g1', organising(game, { 'PUT /api/games/g1/map': fitting }))
  await user.click(await screen.findByRole('button', { name: 'Choose a board layout' }))
  await user.click(within(screen.getByRole('radiogroup', { name: 'Board layout' })).getByRole('radio', { name: 'Standard' }))
  await user.click(screen.getByRole('button', { name: 'Save board layout' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(did(calls, 'PUT', '/api/games/g1/map')[0]!.body).toEqual({ slug: '5-standard', link: null })
})
