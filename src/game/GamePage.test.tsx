import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { copy } from '../copy.ts'
import { keys } from '../queries.ts'
import { SEAT_HEIGHT, seatWidth } from './seats.ts'
import { organiser, player, view } from '../test/fixtures.ts'
import { refuse, renderAt, type Served } from '../test/render.tsx'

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

  it('says so when the browser has switched to another player', async () => {
    renderAt('/game/g1?key=secret', {
      'POST /api/games/g1/enter': { playerName: 'Marcus', asOrganiser: false, switched: true },
      'GET /api/games/g1': view({ me: me('p2') }),
    })
    expect(await screen.findByText('You are now playing as Marcus.')).toBeTruthy()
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

  it('offers another try when the game does not load', async () => {
    let loads = 0
    const { user } = renderAt('/game/g1', {
      'GET /api/games/g1': () => (++loads === 1 ? refuse(500, 'Something went wrong.') : asPlayer),
    })
    expect(await screen.findByText('Something went wrong.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Solstice Showdown' })).toBeTruthy()
  })

  it('asks for a personal link when the browser has none', async () => {
    renderAt('/game/g1', { 'GET /api/games/g1': refuse(403, 'Open your personal link to see this game.') })
    expect(await screen.findByText('Open your personal link to see this game.')).toBeTruthy()
    expect(screen.getByText('The organiser of the game has a link for each player.')).toBeTruthy()
  })

  it('says when a game does not exist', async () => {
    renderAt('/game/g1', { 'GET /api/games/g1': refuse(404, 'This game does not exist.') })
    expect(await screen.findByText('This game does not exist.')).toBeTruthy()
  })
})

describe('the top of the game page', () => {
  it('gives the date with the days to go, and the note with its line breaks', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 18, 12))
    renderAt('/game/g1', { 'GET /api/games/g1': { ...asPlayer, note: 'Doors at 10.\nBring snacks.' } })
    expect(await screen.findByText('Saturday 16 January 2027 · 29 days to go')).toBeTruthy()
    const note = screen.getByText(/Doors at 10\./)
    expect(note.textContent).toBe('Doors at 10.\nBring snacks.')
    expect(getComputedStyle(note).whiteSpace).toBe('pre-line')
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()
  })

  it('leaves out the days to go for a month, and the note when there is none', async () => {
    renderAt('/game/g1', { 'GET /api/games/g1': { ...asPlayer, plannedDate: '2027-03' } })
    expect(await screen.findByText('March 2027')).toBeTruthy()
    expect(screen.queryByTestId('note')).toBeNull()
  })

  it('shows an organiser no note when there is none, and suggests one only inside the field', async () => {
    const { user, calls } = renderAt('/game/g1', organising(asOrganiser, { 'PUT /api/games/g1/details': asOrganiser }))
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    expect(screen.queryByTestId('note')).toBeNull()
    expect(screen.queryByText(copy.form.notePlaceholder)).toBeNull()
    const dialog = within(screen.getByRole('dialog', { name: 'Title, date and note' }))
    const field = dialog.getByLabelText<HTMLTextAreaElement>('Note for players')
    expect(field.placeholder).toBe(copy.form.notePlaceholder)
    expect(field.value).toBe('')
    await user.click(dialog.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(did(calls, 'PUT', '/api/games/g1/details')[0]!.body).toMatchObject({ note: '' }))
  })

  it('tells a player and an organiser where the game stands', async () => {
    renderAt('/game/g1', { 'GET /api/games/g1': asPlayer })
    expect(await screen.findByText('Not started yet')).toBeTruthy()
  })

  it('tells an organiser who is not playing where the game stands', async () => {
    renderAt('/game/g1', organising())
    expect(await screen.findByText('Not started', { selector: '.MuiChip-label' })).toBeTruthy()
  })

  it('gives an organiser who is also a player the chip a player sees', async () => {
    renderAt('/game/g1', organising(view({ isOrganiser: true, me: me('p1') })))
    expect(await screen.findByText('Not started yet')).toBeTruthy()
    expect(screen.queryByText('Not started', { selector: '.MuiChip-label' })).toBeNull()
  })

  it('lets the organiser change the title, date and note at any stage', async () => {
    const started = { ...asOrganiser, stage: 'banning' as const, factionIds: ['arborec'] }
    const { user, calls } = renderAt('/game/g1', organising(started, { 'PUT /api/games/g1/details': { ...started, title: 'Renamed' } }))
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Title, date and note' }))
    await user.clear(dialog.getByLabelText('Title'))
    await user.type(dialog.getByLabelText('Title'), 'Renamed')
    await user.type(dialog.getByLabelText('Note for players'), 'Doors at 10.')
    await user.click(dialog.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Renamed' })).toBeTruthy()
    expect(did(calls, 'PUT', '/api/games/g1/details')[0]!.body).toEqual({
      title: 'Renamed',
      plannedDate: '2027-01-16',
      note: 'Doors at 10.',
    })
  })

  it('keeps a refused save of the details out of the steps after it is cancelled', async () => {
    const started = view({ isOrganiser: true, me: me('p1'), stage: 'banning', factionIds: ['arborec'] })
    const { user } = renderAt(
      '/game/g1',
      organising(started, { 'PUT /api/games/g1/details': refuse(422, 'The details were refused.') }),
    )
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Title, date and note' }))
    await user.click(dialog.getByRole('button', { name: 'Save' }))
    expect(await dialog.findByText('The details were refused.')).toBeTruthy()
    await user.click(dialog.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.queryByText('The details were refused.')).toBeNull()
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

describe('how the game is described', () => {
  it('says how factions are decided with ban and rank, in the owner’s words', async () => {
    renderAt('/game/g1', { 'GET /api/games/g1': asPlayer })
    expect(
      await screen.findByText(
        'In this game, first players may optionally ban a faction. Then players can choose from all of the factions that remain, with ranked preferences. Not banning a faction means that your choices will have priority over those players who do ban a faction.',
      ),
    ).toBeTruthy()
    const steps = within(screen.getByRole('region', { name: 'Steps to game day' }))
    const headings = steps.getAllByRole('heading', { level: 3 })
    for (const heading of headings) expect(heading.closest('button, [role="button"]')).toBeNull()
    const titles = headings.map((h) => h.textContent)
    expect(titles).toHaveLength(3)
    ;['Bans', 'Choose factions', 'Game day'].forEach((title, i) => expect(titles[i]).toContain(title))
    expect(steps.getAllByText('Not started')).toHaveLength(3)
  })

  it('says how factions are decided with choose from a selection', async () => {
    const hand = view({ me: me('p1'), method: 'dealt_sets', setSize: 3, setsVisible: true, speakerMode: 'random' })
    renderAt('/game/g1', { 'GET /api/games/g1': hand })
    expect(
      await screen.findByText(
        'In this game, each player is offered three factions at random and chooses one of them to play. No faction is offered to more than one player. Choices are revealed once every player has chosen.',
      ),
    ).toBeTruthy()
    const steps = within(screen.getByRole('region', { name: 'Steps to game day' }))
    const titles = steps.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(titles).toHaveLength(2)
    ;['Choose your faction', 'Game day'].forEach((title, i) => expect(titles[i]).toContain(title))
  })

  it('lists the game’s settings under About this game', async () => {
    const { user } = renderAt('/game/g1', { 'GET /api/games/g1': asPlayer })
    const heading = await screen.findByRole('heading', { level: 2, name: 'About this game' })
    expect(heading.closest('button, [role="button"]')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'About this game' }))
    const about = within(screen.getByRole('region', { name: 'About this game' }))
    expect(about.getByText('6')).toBeTruthy()
    expect(about.getByText('Prophecy of Kings')).toBeTruthy()
    expect(about.getByText('Ban and rank')).toBeTruthy()
    expect(about.getByText('Drawn at random when the draft starts')).toBeTruthy()
    expect(about.getByText('The player who got their lowest choice')).toBeTruthy()
    expect(about.getByText('Matched to factions')).toBeTruthy()
  })

  it.each([4, 6, 8, 9])('keeps every seat of %i players inside the ring box', async (count) => {
    const many = view({
      me: me('p1'),
      stage: 'banning',
      players: Array.from({ length: count }, (_, i) => player(`p${i + 1}`, `Player ${i + 1}`, { seat: i + 1 })),
    })
    renderAt('/game/g1', { 'GET /api/games/g1': many })
    const ring = within(await screen.findByRole('list', { name: 'Seats' }))
    for (const seat of ring.getAllByRole('listitem')) {
      expect(seat.style.left).toMatch(/%$/)
      for (const box of [296, 340]) {
        const left = (parseFloat(seat.style.left) / 100) * box
        const top = (parseFloat(seat.style.top) / 100) * box
        const half = seatWidth(count, box) / 2
        expect(left - half).toBeGreaterThanOrEqual(-0.01)
        expect(left + half).toBeLessThanOrEqual(box + 0.01)
        expect(top - SEAT_HEIGHT / 2).toBeGreaterThanOrEqual(0)
        expect(top + SEAT_HEIGHT / 2).toBeLessThanOrEqual(box)
      }
    }
  })

  it('says when seats will be decided, before they are known', async () => {
    renderAt('/game/g1', { 'GET /api/games/g1': asPlayer })
    expect(await screen.findByText('Seats will be drawn at random when the draft starts.')).toBeTruthy()
  })

  it('shows the seats clockwise from seat 1 once they are known', async () => {
    const seated = view({ me: me('p1'), stage: 'banning', players: asPlayer.players.map((p, i) => player(p.id, p.name, { seat: i + 1, submitted: i > 3 })) })
    renderAt('/game/g1', { 'GET /api/games/g1': seated })
    const ring = within(await screen.findByRole('list', { name: 'Seats' }))
    expect(ring.getAllByRole('listitem').map((seat) => seat.getAttribute('aria-label'))).toEqual([
      'Seat 1: Hannah (you), still to finish this step',
      'Seat 2: Marcus, still to finish this step',
      'Seat 3: Priya, still to finish this step',
      'Seat 4: Rachel, still to finish this step',
      'Seat 5: Thomas, finished this step',
      'Seat 6: Georgia, finished this step',
    ])
    expect(screen.getByText('2 of 6 players have finished this step.')).toBeTruthy()
  })
})

describe('before the draft starts', () => {
  it('tells a player the draft has not started, with nothing to manage', async () => {
    renderAt('/game/g1', { 'GET /api/games/g1': asPlayer })
    expect(await screen.findByText('The draft has not started. The organiser starts it once the players and settings are right.')).toBeTruthy()
    for (const name of ['Start the draft', 'Delete this game', 'Add a player']) expect(screen.queryByRole('button', { name })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Change the players and settings' })).toBeNull()
    expect(screen.queryByText('Players and links')).toBeNull()
  })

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

  it('deletes the game after confirming and returns to My games', async () => {
    const { user, calls } = renderAt('/game/g1', organising(asOrganiser, { 'DELETE /api/games/g1': { ok: true }, 'GET /api/games': { games: [] } }))
    await user.click(await screen.findByRole('button', { name: 'Delete this game' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Delete this game?' }))
    expect(dialog.getByText('The game and everything in it is deleted. Players’ links stop working. This cannot be undone.')).toBeTruthy()
    await user.click(dialog.getByRole('button', { name: 'Delete this game' }))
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

  it('marks the player whose link the organiser opened', async () => {
    renderAt('/game/g1', organising(view({ isOrganiser: true, me: me('p2') })))
    const row = within(await screen.findByRole('listitem', { name: 'Marcus' }))
    expect(row.getByText('You')).toBeTruthy()
    expect(within(screen.getByRole('listitem', { name: 'Hannah' })).queryByText('You')).toBeNull()
  })

  it('stops saying a link was copied once the link has changed', async () => {
    let urls = 0
    const { user } = renderAt(
      '/game/g1',
      organising(asOrganiser, {
        'GET /api/games/g1/links': () => ({
          links: asOrganiser.players.map((p) => ({ playerId: p.id, url: `http://localhost/game/g1?key=key-${p.id}-${urls}` })),
        }),
        'POST /api/games/g1/players/p2/reset-link': () => (urls++, asOrganiser),
      }),
    )
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockResolvedValue(undefined) }, configurable: true })
    const row = within(await screen.findByRole('listitem', { name: 'Marcus' }))
    await user.click(await row.findByRole('button', { name: 'Copy link' }))
    expect(await row.findByText('Copied')).toBeTruthy()
    await user.click(row.getByRole('button', { name: 'More for Marcus' }))
    await user.click(screen.getByRole('menuitem', { name: 'Reset link' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reset link' }))
    await waitFor(() => expect(row.queryByText('Copied')).toBeNull())
  })

  it('says when the links could not be loaded and loads them again on request', async () => {
    let working = false
    const { user } = renderAt(
      '/game/g1',
      organising(asOrganiser, { 'GET /api/games/g1/links': () => (working ? links : refuse(500, 'The links did not load.')) }),
    )
    const card = within(await screen.findByRole('region', { name: 'Players and links' }))
    expect(await card.findByText('The links did not load.')).toBeTruthy()
    expect(card.queryByRole('button', { name: 'Copy link' })).toBeNull()
    working = true
    await user.click(card.getByRole('button', { name: 'Try again' }))
    expect((await card.findAllByRole('button', { name: 'Copy link' })).length).toBeGreaterThan(0)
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
    await user.type(dialog.getByLabelText('Name'), 'Marc')
    await user.click(dialog.getByRole('button', { name: 'Rename' }))
    await waitFor(() => expect(did(calls, 'PUT', '/api/games/g1/players/p2/name')[0]?.body).toEqual({ name: 'Marc' }))

    await choose('Replace')
    dialog = within(screen.getByRole('dialog', { name: 'Replace Marcus' }))
    expect(dialog.getByText('The new player takes the same place and keeps any choices already made and any faction assigned. Marcus’s current link stops working, and the new player gets a new link.')).toBeTruthy()
    await user.type(dialog.getByLabelText('Name of the new player'), 'Olivia')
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

  describe('removing a player at the leftover step', () => {
    const result = (factionId: string | null) => ({ factionId, colourId: null, rankReceived: 1, drawPosition: 1, priorityPosition: 1, byOrganiser: false })
    const line = 'They are the only player still to finish this step, so the step finishes at once.'
    const removeMarcus = async (waiting: number[]) => {
      const leftover = view({
        isOrganiser: true,
        stage: 'leftover',
        turnPlayerId: 'p2',
        players: asOrganiser.players.map((p, i) =>
          player(p.id, p.name, { seat: i + 1, result: result(waiting.includes(i) ? null : 'winnu') }),
        ),
      })
      const { user } = renderAt('/game/g1', organising(leftover))
      await user.click(within(await screen.findByRole('listitem', { name: 'Marcus' })).getByRole('button', { name: 'More for Marcus' }))
      await user.click(screen.getByRole('menuitem', { name: 'Remove' }))
      return within(screen.getByRole('dialog', { name: 'Remove Marcus?' }))
    }

    it('says the step finishes when the removed player is the only one still choosing', async () => {
      expect((await removeMarcus([1])).getByText(line)).toBeTruthy()
    })

    it('does not say so while other players are still choosing', async () => {
      const dialog = await removeMarcus([1, 2])
      expect(dialog.getByText('Their link stops working.')).toBeTruthy()
      expect(dialog.queryByText(line)).toBeNull()
    })
  })

  it('keeps a refused step submission out of the game controls', async () => {
    const banning = view({
      isOrganiser: true,
      stage: 'banning',
      me: me('p1'),
      players: asOrganiser.players.map((p, i) => player(p.id, p.name, { seat: i + 1, submitted: i === 1 || i === 3 })),
    })
    const { user } = renderAt(
      '/game/g1',
      organising(banning, { 'PUT /api/games/g1/players/p1/ban': refuse(409, 'Someone else changed the game. Try again.') }),
    )
    await user.click(await screen.findByRole('button', { name: 'Do not ban' }))
    const steps = screen.getByRole('region', { name: 'Bans' })
    expect(await within(steps).findByText('Someone else changed the game. Try again.')).toBeTruthy()
    const controls = screen.getByRole('heading', { name: 'Manage the game' }).closest('.MuiCard-root') as HTMLElement
    expect(within(controls).queryByText('Someone else changed the game. Try again.')).toBeNull()
  })

  it('shows a refused change to a player beside the players, not in the game controls', async () => {
    const { user } = renderAt(
      '/game/g1',
      organising(asOrganiser, { 'PUT /api/games/g1/players/p2/name': refuse(400, 'That name is taken.', 'name') }),
    )
    await user.click(within(await screen.findByRole('listitem', { name: 'Marcus' })).getByRole('button', { name: 'More for Marcus' }))
    await user.click(screen.getByRole('menuitem', { name: 'Rename' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Rename' }))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe('That name is taken.')
    expect(within(screen.getByRole('region', { name: 'Players and links' })).getByRole('alert')).toBe(alert)
  })

  it('does not carry a refused start into the edit dialog', async () => {
    const { user } = renderAt('/game/g1', organising(asOrganiser, { 'POST /api/games/g1/start': refuse(400, 'Add more players first.') }))
    await user.click(await screen.findByRole('button', { name: 'Start the draft' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Start the draft' }))
    const manage = screen.getByRole('heading', { name: 'Manage the game' }).closest('.MuiCard-root') as HTMLElement
    expect(await within(manage).findByText('Add more players first.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(within(screen.getByRole('dialog', { name: 'Title, date and note' })).queryByRole('alert')).toBeNull()
  })

  it('shows the link to copy by hand when the browser will not copy it', async () => {
    const { user } = renderAt('/game/g1', organising())
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) }, configurable: true })
    const row = within(await screen.findByRole('listitem', { name: 'Marcus' }))
    await user.click(await row.findByRole('button', { name: 'Copy link' }))
    expect((await row.findByRole('textbox', { name: 'Link for Marcus' }) as HTMLInputElement).value).toBe('http://localhost/game/g1?key=key-p2')
    expect(row.getByText('The link could not be copied automatically. Select it and copy it by hand.')).toBeTruthy()
    expect(row.queryByText('Copied')).toBeNull()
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
    await user.type(dialog.getByLabelText('Name'), 'Olivia')
    await user.click(dialog.getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(did(calls, 'POST', '/api/games/g1/players')[0]?.body).toEqual({ name: 'Olivia' }))
  })

  it('names a player added with no name by their number', async () => {
    const { user, calls } = renderAt('/game/g1', organising(asOrganiser, { 'POST /api/games/g1/players': asOrganiser }))
    await user.click(await screen.findByRole('button', { name: 'Add a player' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Add a player' }))
    const field = dialog.getByLabelText('Name')
    const next = `Player ${asOrganiser.players.length + 1}`
    expect(field.getAttribute('placeholder')).toBe(next)
    await user.click(dialog.getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(did(calls, 'POST', '/api/games/g1/players')[0]?.body).toEqual({ name: next }))
  })

  it('restarts the draft after confirming, once it has started', async () => {
    const banning = { ...asOrganiser, stage: 'banning' as const }
    const { user, calls } = renderAt('/game/g1', organising(banning, { 'POST /api/games/g1/restart': asOrganiser }))
    await user.click(await screen.findByRole('button', { name: 'Restart the draft' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Restart the draft?' }))
    expect(dialog.getByText('Every ban, ranking, choice and assigned faction is cleared, and the game goes back to before the draft started.')).toBeTruthy()
    await user.click(dialog.getByRole('button', { name: 'Restart the draft' }))
    await waitFor(() => expect(did(calls, 'POST', '/api/games/g1/restart')).toHaveLength(1))
    expect(await screen.findByRole('button', { name: 'Start the draft' })).toBeTruthy()
  })

  it('sets the seats when the organiser decides them', async () => {
    const manual = view({ isOrganiser: true, seatMode: 'manual', players: asOrganiser.players.slice(0, 3).map((p, i) => player(p.id, p.name, { seat: i + 1 })) })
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
  const result = (factionId: string, colourId: string | null) => ({ factionId, colourId, rankReceived: null, drawPosition: null, priorityPosition: null, byOrganiser: true })
  const three = (results: ReturnType<typeof result>[], changes: Partial<ReturnType<typeof view>> = {}) =>
    view({
      method: 'assigned',
      speakerMode: 'table',
      isOrganiser: true,
      players: ['Hannah', 'Marcus', 'Priya'].map((name, i) => player(`p${i + 1}`, name, { seat: i + 1, result: results[i] ?? null, submitted: !!results[i] })),
      ...changes,
    })

  it('says the organiser gave out the factions when the game is ready', async () => {
    const game = three([result('arborec', 'green'), result('winnu', 'orange'), result('empyrean', 'purple')], { stage: 'ready', isOrganiser: false })
    const { user } = renderAt('/game/g1', { 'GET /api/games/g1': game })
    await user.click(await screen.findByRole('button', { name: /How the factions were assigned/ }))
    expect(screen.getByText('The organiser gave each player a faction.')).toBeTruthy()
    expect(screen.queryByRole('list', { name: 'Order of assignment' })).toBeNull()
  })

  it('tells the organiser what adding a player means while assigning', async () => {
    const { user } = renderAt('/game/g1', organising(three([], { stage: 'picking', factionIds: ['arborec'] })))
    await user.click(await screen.findByRole('button', { name: 'Add a player' }))
    expect(await screen.findByText('You give this player a faction along with the others.')).toBeTruthy()
  })

  it('tells the organiser that adding a player after confirming reopens the game for that player alone', async () => {
    const ready = three([result('arborec', 'green'), result('winnu', 'orange'), result('empyrean', 'purple')], { stage: 'ready' })
    const { user } = renderAt('/game/g1', organising(ready))
    await user.click(await screen.findByRole('button', { name: 'Add a player' }))
    expect(await screen.findByText('You give this player a faction and confirm again. The other players keep their factions, colours and seats.')).toBeTruthy()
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

    it('says so even when the removed player has been given a faction', async () => {
      expect((await removePriya([result('arborec', 'green'), result('winnu', 'orange'), result('empyrean', null)])).getByText(line)).toBeTruthy()
    })

    it('does not say so while another player has no colour yet', async () => {
      const dialog = await removePriya([result('arborec', 'green'), result('winnu', null)])
      expect(dialog.queryByText(line)).toBeNull()
      expect(dialog.queryByText('They are the only player still to finish this step, so the step finishes at once.')).toBeNull()
    })

    it('does not say so when the removed player is confirmed', async () => {
      const dialog = await removePriya([result('arborec', 'green'), result('winnu', 'orange'), result('empyrean', 'purple')])
      expect(dialog.queryByText(line)).toBeNull()
    })
  })
})
