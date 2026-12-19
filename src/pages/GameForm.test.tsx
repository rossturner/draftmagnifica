import { act, screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { copy } from '../copy.ts'
import { organiser, view } from '../test/fixtures.ts'
import { refuse, renderAt } from '../test/render.tsx'

const sent = (calls: { method: string; path: string; body: unknown }[], method: string, path: string) =>
  calls.find((call) => call.method === method && call.path === path)?.body

const titles = (group: string) =>
  within(screen.getByRole('radiogroup', { name: group }))
    .getAllByRole('radio')
    .map((radio) => document.getElementById(radio.getAttribute('aria-labelledby')!)!.textContent)
const card = (group: string, name: string) => within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name })

async function fillThree(user: UserEvent) {
  await user.type(await screen.findByLabelText('Title'), 'Solstice Showdown')
  await user.type(screen.getByLabelText('Player 2'), 'Hannah')
  await user.type(screen.getByLabelText('Player 3'), 'Marcus')
}

describe('creating a game', () => {
  it('suggests a note inside the field and sends none when it is left alone', async () => {
    const { user, calls } = renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'new-id' } })
    await fillThree(user)
    const field = screen.getByLabelText<HTMLTextAreaElement>('Note for players')
    expect(field.placeholder).toBe(copy.form.notePlaceholder)
    expect(screen.queryByText(copy.form.notePlaceholder)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    await waitFor(() => expect(sent(calls, 'POST', '/api/games')).toMatchObject({ note: '' }))
  })

  it('sends the form and opens the new game', async () => {
    const { user, calls } = renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'new-id' } })
    await fillThree(user)
    await user.type(screen.getByLabelText('Note for players'), 'Doors at 10.')
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/game/new-id'))
    expect(sent(calls, 'POST', '/api/games')).toEqual({
      title: 'Solstice Showdown',
      plannedDate: null,
      note: 'Doors at 10.',
      expansionIds: ['pok', 'te'],
      method: 'dealt_sets',
      setSize: 3,
      setsVisible: true,
      seatMode: 'random',
      colourMode: 'faction',
      speakerMode: 'random',
      playerNames: ['Rachel', 'Hannah', 'Marcus'],
    })
  })

  it('sends a month', async () => {
    const { user, calls } = renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'new-id' } })
    await fillThree(user)
    await user.click(screen.getByRole('button', { name: 'Month' }))
    await user.click(screen.getByRole('button', { name: /Choose date/ }))
    await user.click(await screen.findByRole('radio', { name: 'March' }))
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    await waitFor(() => expect(sent(calls, 'POST', '/api/games')).toMatchObject({ plannedDate: expect.stringMatching(/^\d{4}-03$/) }))
  })

  it('lists the date options from least to most decided', async () => {
    renderAt('/games/new', organiser)
    const options = within(await screen.findByRole('group', { name: 'Date' })).getAllByRole('button')
    expect(options.map((option) => option.textContent)).toEqual(['No date yet', 'Month', 'Exact day'])
  })

  it('sends an exact day', async () => {
    const { user, calls } = renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'new-id' } })
    await fillThree(user)
    await user.click(screen.getByRole('button', { name: 'Exact day' }))
    await user.click(screen.getByRole('button', { name: /Choose date/ }))
    await user.click(await screen.findByRole('gridcell', { name: '15' }))
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    await waitFor(() => expect(sent(calls, 'POST', '/api/games')).toMatchObject({ plannedDate: expect.stringMatching(/^\d{4}-\d{2}-15$/) }))
  })

  it('explains what the form is for and what is fixed once the draft starts', async () => {
    renderAt('/games/new', organiser)
    expect(
      await screen.findByText(
        'Use this form to start planning a new game of Twilight Imperium. Most settings can be changed at any time, except for the expansions and how factions, seats, the speaker and colours are decided. Those are fixed once the draft starts, unless you restart it.',
      ),
    ).toBeTruthy()
  })

  it('says how many players the chosen expansions allow', async () => {
    const { user } = renderAt('/games/new', organiser)
    expect(await screen.findByText(/a game can have up to 9 players\./)).toBeTruthy()
    await user.click(screen.getByRole('checkbox', { name: 'Thunder’s Edge' }))
    expect(screen.getByText(/a game can have up to 8 players\./)).toBeTruthy()
    await user.click(screen.getByRole('checkbox', { name: 'Prophecy of Kings' }))
    expect(screen.getByText(/a game can have up to 6 players\./)).toBeTruthy()
  })

  it('stops at 9 players and warns what a game of 9 needs', async () => {
    const { user } = renderAt('/games/new', organiser)
    const nine = 'A game of 9 players needs house rules, and a set of player components to go with the grey units from Thunder’s Edge.'
    await screen.findByLabelText('Player 3')
    for (let n = 4; n <= 8; n++) await user.click(screen.getByRole('button', { name: 'Add a player' }))
    expect(screen.queryByText(nine)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Add a player' }))
    expect(screen.getByLabelText('Player 9')).toBeTruthy()
    expect(screen.getByText(nine)).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Add a player' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('shows each setup choice as a row of cards, with the defaults chosen', async () => {
    renderAt('/games/new', organiser)
    await screen.findByLabelText('Title')
    expect(titles('Setup')).toEqual(['One step at a time', 'Twilight’s Fall', 'Milty draft'])
    expect(titles('Factions')).toEqual(['Choose from a selection', 'Ban and rank', 'Assigned by you'])
    expect(titles('Map')).toEqual(['At the table', 'Built by the players', 'Randomised', 'Built by you', 'Imported'])
    expect(titles('Seats')).toEqual(['At random', 'Set by you'])
    expect(titles('Speaker')).toEqual(['At random', 'Chosen by you', 'At the table'])
    expect(titles('Colours')).toEqual(['Matched to factions', 'Chosen by players', 'At random'])
    for (const [group, name] of [['Setup', 'One step at a time'], ['Factions', 'Choose from a selection'], ['Map', 'At the table'], ['Seats', 'At random'], ['Speaker', 'At random'], ['Colours', 'Matched to factions']] as const) {
      expect(card(group, name)).toHaveProperty('checked', true)
    }
  })

  it('marks what is not built yet as coming later and does not let it be chosen', async () => {
    renderAt('/games/new', organiser)
    await screen.findByLabelText('Title')
    expect(screen.getAllByText('Coming later')).toHaveLength(6)
    for (const [group, name] of [['Setup', 'Twilight’s Fall'], ['Setup', 'Milty draft'], ['Map', 'Built by the players'], ['Map', 'Randomised'], ['Map', 'Built by you'], ['Map', 'Imported']] as const) {
      expect(card(group, name)).toHaveProperty('disabled', true)
    }
  })

  it('offers the settings for choose from a selection only while it is chosen', async () => {
    const { user } = renderAt('/games/new', organiser)
    expect(await screen.findByLabelText('Factions per player')).toHaveProperty('value', '3')
    expect(screen.getByRole('checkbox', { name: 'Players can see which factions the others are offered' })).toHaveProperty('checked', true)
    await user.click(card('Factions', 'Ban and rank'))
    expect(screen.queryByLabelText('Factions per player')).toBeNull()
  })

  it('says how many factions each player can be offered before anything is submitted', async () => {
    renderAt('/games/new', organiser)
    expect(await screen.findByText('Each player can be offered 2 to 5 factions.')).toBeTruthy()
  })

  it('gives only the player-count error when the expansions do not allow that many players', async () => {
    const { user, calls } = renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'new-id' } })
    await fillThree(user)
    await user.click(screen.getByRole('checkbox', { name: 'Prophecy of Kings' }))
    for (let added = 0; added < 6; added++) await user.click(screen.getByRole('button', { name: 'Add a player' }))
    expect(screen.queryByText(/Each player can be offered/)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    expect(await screen.findByText('A game of 9 players requires Prophecy of Kings and Thunder’s Edge.')).toBeTruthy()
    expect(screen.queryByText(/Each player can be offered/)).toBeNull()
    expect(screen.getByLabelText('Factions per player').getAttribute('aria-invalid')).toBe('false')
    expect(sent(calls, 'POST', '/api/games')).toBeUndefined()
  })

  it('starts with fewer factions per player when 3 would be too many', async () => {
    const { user, calls } = renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'new-id' } })
    await fillThree(user)
    for (let added = 0; added < 3; added++) await user.click(screen.getByRole('button', { name: 'Add a player' }))
    expect(screen.getByLabelText('Factions per player')).toHaveProperty('value', '2')
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    await waitFor(() => expect(sent(calls, 'POST', '/api/games')).toMatchObject({ method: 'dealt_sets', setSize: 2 }))
  })

  it('offers the lowest-choice speaker only with ban and rank, and first', async () => {
    const { user } = renderAt('/games/new', organiser)
    await screen.findByLabelText('Title')
    await user.click(card('Factions', 'Ban and rank'))
    expect(titles('Speaker')).toEqual(['Lowest choice', 'At random', 'Chosen by you', 'At the table'])
    expect(card('Speaker', 'At random')).toHaveProperty('checked', true)
  })

  it('keeps a speaker or colours choice when the organiser looks at another faction method and comes back', async () => {
    const { user, calls } = renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'new-id' } })
    await fillThree(user)
    await user.click(card('Factions', 'Ban and rank'))
    await user.click(card('Speaker', 'Lowest choice'))
    await user.click(card('Colours', 'Chosen by players'))
    card('Factions', 'Ban and rank').focus()
    await user.keyboard('{ArrowRight}')
    expect(card('Factions', 'Assigned by you')).toHaveProperty('checked', true)
    expect(titles('Speaker')).toEqual(['At random', 'Chosen by you', 'At the table'])
    expect(card('Speaker', 'At random')).toHaveProperty('checked', true)
    expect(titles('Colours')).toEqual(['Matched to factions', 'At random'])
    expect(card('Colours', 'Matched to factions')).toHaveProperty('checked', true)
    await user.keyboard('{ArrowLeft}')
    expect(card('Speaker', 'Lowest choice')).toHaveProperty('checked', true)
    expect(card('Colours', 'Chosen by players')).toHaveProperty('checked', true)
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    await waitFor(() => expect(sent(calls, 'POST', '/api/games')).toMatchObject({ method: 'ban_rank', speakerMode: 'draft', colourMode: 'players' }))
  })

  it('sends a speaker and colours that fit when factions are assigned by the organiser', async () => {
    const { user, calls } = renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'new-id' } })
    await fillThree(user)
    await user.click(card('Factions', 'Ban and rank'))
    await user.click(card('Speaker', 'Lowest choice'))
    await user.click(card('Colours', 'Chosen by players'))
    await user.click(card('Factions', 'Assigned by you'))
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    await waitFor(() =>
      expect(sent(calls, 'POST', '/api/games')).toMatchObject({ method: 'assigned', setSize: null, setsVisible: null, speakerMode: 'random', colourMode: 'faction' }),
    )
  })

  it('explains the seats and nothing else under a heading', async () => {
    renderAt('/games/new', organiser)
    expect(await screen.findByText('This determines the order of the players seated around the game table.')).toBeTruthy()
    expect(screen.queryByText('How each player ends up with a faction.')).toBeNull()
  })

  it('holds the number of players to what the expansions allow', async () => {
    const { user, calls } = renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'new-id' } })
    await fillThree(user)
    await user.click(screen.getByRole('checkbox', { name: 'Prophecy of Kings' }))
    for (let n = 4; n <= 7; n++) {
      await user.click(screen.getByRole('button', { name: 'Add a player' }))
      await user.type(screen.getByLabelText(`Player ${n}`), `Player ${n}`)
    }
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    expect(screen.getByText('A game of 7 or 8 players requires Prophecy of Kings.')).toBeTruthy()
    expect(sent(calls, 'POST', '/api/games')).toBeUndefined()
    await user.click(screen.getByRole('checkbox', { name: 'Prophecy of Kings' }))
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    await waitFor(() => expect(sent(calls, 'POST', '/api/games')).toMatchObject({ expansionIds: ['pok', 'te'] }))
  })

  it('starts with Prophecy of Kings and Thunder’s Edge ticked', async () => {
    renderAt('/games/new', organiser)
    expect(((await screen.findByRole('checkbox', { name: 'Prophecy of Kings' })) as HTMLInputElement).checked).toBe(true)
    expect((screen.getByRole('checkbox', { name: 'Thunder’s Edge' }) as HTMLInputElement).checked).toBe(true)
    expect((screen.getByRole('checkbox', { name: /^Discordant Stars/ }) as HTMLInputElement).checked).toBe(false)
  })

  it('needs Prophecy of Kings before Discordant Stars can be ticked', async () => {
    const { user } = renderAt('/games/new', organiser)
    const stars = (await screen.findByRole('checkbox', { name: /^Discordant Stars/ })) as HTMLInputElement
    expect(stars.disabled).toBe(false)
    await user.click(screen.getByRole('checkbox', { name: 'Prophecy of Kings' }))
    expect(stars.disabled).toBe(true)
    await user.click(screen.getByRole('checkbox', { name: 'Prophecy of Kings' }))
    await user.click(stars)
    expect(stars.checked).toBe(true)
    await user.click(screen.getByRole('checkbox', { name: 'Prophecy of Kings' }))
    expect(stars.checked).toBe(false)
  })

  it('offers Uncharted Space with or without the other expansions', async () => {
    const { user, calls } = renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'new-id' } })
    const space = (await screen.findByRole('checkbox', { name: /Uncharted Space/ })) as HTMLInputElement
    expect(space.checked).toBe(false)
    expect(space.disabled).toBe(false)
    expect(screen.getByText(/fan expansion by the Discordant Stars team, adds 24 system tiles for maps/)).toBeTruthy()
    await user.click(screen.getByRole('checkbox', { name: 'Prophecy of Kings' }))
    expect(space.disabled).toBe(false)
    await user.click(space)
    expect(space.checked).toBe(true)
    await fillThree(user)
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    await waitFor(() => expect(sent(calls, 'POST', '/api/games')).toMatchObject({ expansionIds: ['te', 'us'] }))
  })

  it('fills in the organiser’s name as the first player', async () => {
    renderAt('/games/new', organiser)
    expect(((await screen.findByLabelText('Player 1')) as HTMLInputElement).value).toBe('Rachel')
    expect((screen.getByLabelText('Player 2') as HTMLInputElement).value).toBe('')
    expect(screen.getByLabelText('Player 2').getAttribute('placeholder')).toBe('Player 2')
  })

  it('names a player left blank by their number', async () => {
    const { user, calls } = renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'new-id' } })
    await user.type(await screen.findByLabelText('Title'), 'Solstice Showdown')
    await user.type(screen.getByLabelText('Player 3'), '  ')
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    await waitFor(() => expect(sent(calls, 'POST', '/api/games')).toMatchObject({ playerNames: ['Rachel', 'Player 2', 'Player 3'] }))
  })

  it('checks the form before sending it, and says what is wrong beside each field', async () => {
    const { user, calls } = renderAt('/games/new', organiser)
    await user.type(await screen.findByLabelText('Player 2'), 'x'.repeat(41))
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    expect(screen.getByText('Enter a title.')).toBeTruthy()
    expect(screen.getAllByText('A name can be at most 40 characters.')).toHaveLength(1)
    expect(screen.getByLabelText('Player 2').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByLabelText('Player 1').getAttribute('aria-invalid')).not.toBe('true')
    expect(sent(calls, 'POST', '/api/games')).toBeUndefined()
  })

  it('shows a refused number of offered factions beside that field', async () => {
    const { user } = renderAt('/games/new', {
      ...organiser,
      'POST /api/games': () => refuse(400, 'Each player can be offered 2 to 5 factions.', 'setSize'),
    })
    await fillThree(user)
    await user.click(screen.getByRole('radio', { name: /Choose from a selection/ }))
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    expect(await screen.findByText('Each player can be offered 2 to 5 factions.')).toBeTruthy()
    expect(screen.getByLabelText('Factions per player').getAttribute('aria-invalid')).toBe('true')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('does not ask whether the organiser is playing', async () => {
    renderAt('/games/new', organiser)
    await screen.findByLabelText('Player 1')
    expect(screen.queryByRole('checkbox', { name: 'I am playing in this game' })).toBeNull()
    expect(screen.queryByRole('combobox', { name: 'Playing as' })).toBeNull()
  })

  it('waits for the sign-in check before showing the form, and says when it fails', async () => {
    let working = false
    const { user } = renderAt('/games/new', { 'GET /api/auth/me': () => (working ? organiser['GET /api/auth/me'] : refuse(500, 'Something went wrong.')) })
    expect(await screen.findByText('Something went wrong.')).toBeTruthy()
    expect(screen.queryByLabelText('Title')).toBeNull()
    working = true
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByLabelText('Title')).toBeTruthy()
  })

  it('shows what the server refuses beside its field, or under the form', async () => {
    let attempt = 0
    const refusals = [refuse(400, 'A title can be at most 100 characters.', 'title'), refuse(409, 'You can have 50 games at once. Delete one to make room.')]
    const { user } = renderAt('/games/new', { ...organiser, 'POST /api/games': () => refusals[attempt++] })
    await fillThree(user)
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    expect(await screen.findByText('A title can be at most 100 characters.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    expect(await screen.findByText('You can have 50 games at once. Delete one to make room.')).toBeTruthy()
  })

  it('sends someone who is not signed in to the homepage', async () => {
    renderAt('/games/new')
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/'))
  })
})

describe('changing a game before the draft starts', () => {
  const game = view({ isOrganiser: true, note: 'Doors at 10.', me: null, players: view().players.slice(0, 4) })

  it('fills the form from the game and saves it in one request', async () => {
    const { user, calls } = renderAt('/game/g1/edit', { ...organiser, 'GET /api/games/g1': game, 'PUT /api/games/g1': game })
    expect(((await screen.findByLabelText('Title')) as HTMLInputElement).value).toBe('Solstice Showdown')
    expect((screen.getByRole('checkbox', { name: 'Prophecy of Kings' }) as HTMLInputElement).checked).toBe(true)
    expect(card('Factions', 'Ban and rank')).toHaveProperty('checked', true)
    expect(card('Speaker', 'Lowest choice')).toHaveProperty('checked', true)
    await user.clear(screen.getByLabelText('Player 2'))
    await user.type(screen.getByLabelText('Player 2'), 'Marc')
    await user.click(screen.getByRole('button', { name: 'Remove player 4' }))
    await user.click(screen.getByRole('button', { name: 'Add a player' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/game/g1'))
    expect(sent(calls, 'PUT', '/api/games/g1')).toEqual({
      title: 'Solstice Showdown',
      plannedDate: '2027-01-16',
      note: 'Doors at 10.',
      expansionIds: ['pok'],
      method: 'ban_rank',
      setSize: null,
      setsVisible: null,
      seatMode: 'random',
      colourMode: 'faction',
      speakerMode: 'draft',
      players: [
        { id: 'p1', name: 'Hannah' },
        { id: 'p2', name: 'Marc' },
        { id: 'p3', name: 'Priya' },
        { id: null, name: 'Player 4' },
      ],
    })
  })

  it('keeps the lowest-choice speaker of a ban and rank game after looking at other faction methods', async () => {
    const { user, calls } = renderAt('/game/g1/edit', { ...organiser, 'GET /api/games/g1': game, 'PUT /api/games/g1': game })
    await screen.findByLabelText('Title')
    card('Factions', 'Ban and rank').focus()
    await user.keyboard('{ArrowRight}')
    expect(card('Factions', 'Assigned by you')).toHaveProperty('checked', true)
    await user.keyboard('{ArrowLeft}')
    expect(card('Factions', 'Ban and rank')).toHaveProperty('checked', true)
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(sent(calls, 'PUT', '/api/games/g1')).toMatchObject({ speakerMode: 'draft', method: 'ban_rank' }))
  })

  it('says the form is closed once the draft has started', async () => {
    renderAt('/game/g1/edit', { ...organiser, 'GET /api/games/g1': { ...game, stage: 'banning' } })
    expect(await screen.findByText('The draft has started, so the settings can no longer be changed. Players can still be added, removed or replaced on the game page.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Back to the game' }).getAttribute('href')).toBe('/game/g1')
    expect(screen.queryByLabelText('Title')).toBeNull()
  })

  it('fetches the game again when saving is refused because it changed, and shows the new values', async () => {
    let fetched = 0
    const changed = { ...game, title: 'Midwinter Showdown', stage: 'setting_up' as const }
    const { user, calls } = renderAt('/game/g1/edit', {
      ...organiser,
      'GET /api/games/g1': () => (fetched++ === 0 ? game : changed),
      'PUT /api/games/g1': refuse(409, 'Someone else changed this game. Check the changes and save again.'),
    })
    await user.type(await screen.findByLabelText('Title'), ' Two')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Someone else changed this game. Check the changes and save again.')).toBeTruthy()
    await waitFor(() => expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Midwinter Showdown'))
    expect(calls.filter((call) => call.method === 'GET' && call.path === '/api/games/g1')).toHaveLength(2)
  })

  it('shows the closed message when the refetched game has started', async () => {
    let fetched = 0
    const { user } = renderAt('/game/g1/edit', {
      ...organiser,
      'GET /api/games/g1': () => (fetched++ === 0 ? game : { ...game, stage: 'banning' }),
      'PUT /api/games/g1': refuse(409, 'The draft has already started.'),
    })
    await user.click(await screen.findByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('The draft has started, so the settings can no longer be changed. Players can still be added, removed or replaced on the game page.')).toBeTruthy()
  })

  it('tells someone who is not the organiser that only the organiser can change the game', async () => {
    renderAt('/game/g1/edit', { ...organiser, 'GET /api/games/g1': { ...game, isOrganiser: false } })
    expect(await screen.findByText('Only the organiser can change this game.')).toBeTruthy()
    expect(screen.queryByText('The draft has started, so the settings can no longer be changed. Players can still be added, removed or replaced on the game page.')).toBeNull()
    expect(screen.queryByLabelText('Title')).toBeNull()
  })

  it('sends someone who is not signed in to the homepage', async () => {
    renderAt('/game/g1/edit', { 'GET /api/games/g1': { ...game, isOrganiser: false } })
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/'))
  })

  it('keeps the form and what was typed when a background fetch fails', async () => {
    let fetched = 0
    const { user, client } = renderAt('/game/g1/edit', {
      ...organiser,
      'GET /api/games/g1': () => (fetched++ === 0 ? game : refuse(500, 'Something went wrong.')),
    })
    await user.type(await screen.findByLabelText('Title'), ' Two')
    await act(() => client.invalidateQueries({ queryKey: ['game', 'g1'] }))
    await waitFor(() => expect(fetched).toBe(2))
    expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Solstice Showdown Two')
  })
})
