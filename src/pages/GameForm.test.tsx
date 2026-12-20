import { act, screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { organiser, view } from '../test/fixtures.ts'
import { enter, refuse, renderAt } from '../test/render.tsx'

const sent = (calls: { method: string; path: string; body: unknown }[], method: string, path: string) =>
  calls.find((call) => call.method === method && call.path === path)?.body

const titles = (group: string) =>
  within(screen.getByRole('radiogroup', { name: group }))
    .getAllByRole('radio')
    .map((radio) => document.getElementById(radio.getAttribute('aria-labelledby')!)!.textContent)
const card = (group: string, name: string) => within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name })

async function fillThree(user: UserEvent) {
  await enter(user, await screen.findByLabelText('Title'), 'Solstice Showdown')
  await enter(user, screen.getByLabelText('Player 2'), 'Hannah')
  await enter(user, screen.getByLabelText('Player 3'), 'Marcus')
}

describe('creating a game', () => {
  it('sends the form and opens the new game', async () => {
    const { user, calls } = renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'new-id' } })
    await fillThree(user)
    await enter(user, screen.getByLabelText('Note for players'), 'Doors at 10.')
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
    await enter(user, await screen.findByLabelText('Title'), 'Solstice Showdown')
    await user.click(screen.getByRole('button', { name: 'Month' }))
    await user.click(screen.getByRole('button', { name: /Choose date/ }))
    await user.click(await screen.findByRole('radio', { name: 'March' }))
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    await waitFor(() => expect(sent(calls, 'POST', '/api/games')).toMatchObject({ plannedDate: expect.stringMatching(/^\d{4}-03$/) }))
  })

  it('sends an exact day', async () => {
    const { user, calls } = renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'new-id' } })
    await enter(user, await screen.findByLabelText('Title'), 'Solstice Showdown')
    await user.click(screen.getByRole('button', { name: 'Exact day' }))
    await user.click(screen.getByRole('button', { name: /Choose date/ }))
    await user.click(await screen.findByRole('gridcell', { name: '15' }))
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    await waitFor(() => expect(sent(calls, 'POST', '/api/games')).toMatchObject({ plannedDate: expect.stringMatching(/^\d{4}-\d{2}-15$/) }))
  })

  it('starts with fewer factions per player when 3 would be too many', async () => {
    const { user, calls } = renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'new-id' } })
    await enter(user, await screen.findByLabelText('Title'), 'Solstice Showdown')
    for (let added = 0; added < 3; added++) await user.click(screen.getByRole('button', { name: 'Add a player' }))
    expect(screen.getByLabelText('Factions per player')).toHaveProperty('value', '2')
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    await waitFor(() => expect(sent(calls, 'POST', '/api/games')).toMatchObject({ method: 'dealt_sets', setSize: 2 }))
  })

  it('keeps a speaker or colours choice when the organiser looks at another faction method and comes back', async () => {
    const { user, calls } = renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'new-id' } })
    await enter(user, await screen.findByLabelText('Title'), 'Solstice Showdown')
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

  it('names a player left blank by their number', async () => {
    const { user, calls } = renderAt('/games/new', { ...organiser, 'POST /api/games': { id: 'new-id' } })
    await enter(user, await screen.findByLabelText('Title'), 'Solstice Showdown')
    await enter(user, screen.getByLabelText('Player 3'), '  ')
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    await waitFor(() => expect(sent(calls, 'POST', '/api/games')).toMatchObject({ playerNames: ['Rachel', 'Player 2', 'Player 3'] }))
  })

  it('checks the form before sending it, and says what is wrong beside each field', async () => {
    const { user, calls } = renderAt('/games/new', organiser)
    await enter(user, await screen.findByLabelText('Player 2'), 'x'.repeat(41))
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    expect(screen.getByText('Enter a title.')).toBeTruthy()
    expect(screen.getAllByText('A name can be at most 40 characters.')).toHaveLength(1)
    expect(screen.getByLabelText('Player 2').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByLabelText('Player 1').getAttribute('aria-invalid')).not.toBe('true')
    expect(sent(calls, 'POST', '/api/games')).toBeUndefined()
  })

  it('shows what the server refuses beside its field, or under the form', async () => {
    let attempt = 0
    const refusals = [refuse(400, 'A title can be at most 100 characters.', 'title'), refuse(409, 'You can have 50 games at once. Delete one to make room.')]
    const { user } = renderAt('/games/new', { ...organiser, 'POST /api/games': () => refusals[attempt++] })
    await enter(user, await screen.findByLabelText('Title'), 'Solstice Showdown')
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    expect(await screen.findByText('A title can be at most 100 characters.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Create game' }))
    expect(await screen.findByText('You can have 50 games at once. Delete one to make room.')).toBeTruthy()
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
    await enter(user, screen.getByLabelText('Player 2'), 'Marc')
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
    await enter(user, await screen.findByLabelText('Title'), ' Two')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Someone else changed this game. Check the changes and save again.')).toBeTruthy()
    await waitFor(() => expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Midwinter Showdown'))
    expect(calls.filter((call) => call.method === 'GET' && call.path === '/api/games/g1')).toHaveLength(2)
  })

  it('keeps the form and what was typed when a background fetch fails', async () => {
    let fetched = 0
    const { user, client } = renderAt('/game/g1/edit', {
      ...organiser,
      'GET /api/games/g1': () => (fetched++ === 0 ? game : refuse(500, 'Something went wrong.')),
    })
    await enter(user, await screen.findByLabelText('Title'), ' Two')
    await act(() => client.invalidateQueries({ queryKey: ['game', 'g1'] }))
    await waitFor(() => expect(fetched).toBe(2))
    expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Solstice Showdown Two')
  })
})
