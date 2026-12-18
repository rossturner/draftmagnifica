import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { catalogue, organiser, player, view } from '../test/fixtures.ts'
import { refuse, renderAt, type Served } from '../test/render.tsx'

type View = ReturnType<typeof view>
const pool = catalogue.factions.filter((f) => f.expansionId === 'base' || f.expansionId === 'pok').map((f) => f.id)
const mine = (changes: Partial<NonNullable<View['me']>> = {}) => ({ playerId: 'p1', ban: null, ranking: null, colourRanking: [], set: [], pick: null, ...changes })
const seated = (changes: (i: number) => Parameters<typeof player>[2] = () => ({})) =>
  view().players.map((p, i) => player(p.id, p.name, { seat: i + 1, ...changes(i) }))
const banning = (changes: Partial<View> = {}) =>
  view({ stage: 'banning', factionIds: pool, me: mine(), players: seated((i) => ({ submitted: i === 1 || i === 3 })), ...changes })
const ranking = (changes: Partial<View> = {}) =>
  view({
    stage: 'ranking',
    factionIds: pool.filter((id) => id !== 'barony-of-letnev' && id !== 'yssaril-tribes'),
    me: mine({ ban: { factionId: null } }),
    players: seated((i) => ({
      submitted: i === 3,
      ban: { factionId: i === 1 ? 'barony-of-letnev' : i === 2 ? 'yssaril-tribes' : null, byOrganiser: false },
    })),
    ...changes,
  })
const serve = (game: View, more: Served = {}): Served => ({ 'GET /api/games/g1': game, ...more })
const body = (calls: { method: string; path: string; body: unknown }[], path: string) =>
  calls.find((call) => call.method === 'PUT' && call.path === path)?.body
const tiles = (scope: ReturnType<typeof within>): HTMLElement[] => scope.getAllByRole('button').filter((b: HTMLElement) => b.hasAttribute('aria-pressed'))
const step = (name: string) => within(screen.getByRole('region', { name }))

describe('banning', () => {
  it('says what a ban does and why a player might not ban', async () => {
    renderAt('/game/g1', serve(banning()))
    const bans = within(await screen.findByRole('region', { name: 'Bans' }))
    expect(bans.getByText('You may ban one faction. A banned faction cannot be played by anyone in this game, including you.')).toBeTruthy()
    expect(
      bans.getByText('Banning is optional. Players who do not ban have priority when factions are assigned, so they are more likely to get the faction they want most.'),
    ).toBeTruthy()
    expect(bans.getByText('All bans are revealed together once every player has decided.')).toBeTruthy()
    expect(bans.getByText('Select a faction’s icon to read about it.')).toBeTruthy()
    expect(screen.getByText('Your turn')).toBeTruthy()
  })

  it('lists the factions by expansion and narrows them with a search', async () => {
    const { user } = renderAt('/game/g1', serve(banning()))
    const bans = within(await screen.findByRole('region', { name: 'Bans' }))
    expect(bans.getByRole('heading', { name: 'Base game' })).toBeTruthy()
    expect(bans.getByRole('heading', { name: 'Prophecy of Kings' })).toBeTruthy()
    expect(tiles(bans)).toHaveLength(pool.length)
    await user.type(bans.getByRole('searchbox', { name: 'Search factions' }), 'nom')
    expect(tiles(bans).map((o) => o.getAttribute('aria-label'))).toEqual(['Nomad'])
    expect(bans.queryByRole('heading', { name: 'Base game' })).toBeNull()
  })

  it('bans the chosen faction and then says it can be changed', async () => {
    const banned = banning({ me: mine({ ban: { factionId: 'barony-of-letnev' } }) })
    const { user, calls } = renderAt('/game/g1', serve(banning(), { 'PUT /api/games/g1/players/p1/ban': banned }))
    const bans = within(await screen.findByRole('region', { name: 'Bans' }))
    expect((bans.getByRole('button', { name: 'Ban a faction' }) as HTMLButtonElement).disabled).toBe(true)
    await user.click(bans.getByRole('button', { name: 'Barony of Letnev' }))
    await user.click(bans.getByRole('button', { name: 'Ban the Barony of Letnev' }))
    expect(await screen.findByText('You have banned the Barony of Letnev. You can change this until the last player has decided.')).toBeTruthy()
    expect(body(calls, '/api/games/g1/players/p1/ban')).toEqual({ factionId: 'barony-of-letnev' })
    await user.click(screen.getByRole('button', { name: 'Change my decision' }))
    expect(step('Bans').getByRole('button', { name: 'Barony of Letnev' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('records a decision not to ban', async () => {
    const declined = banning({ me: mine({ ban: { factionId: null } }) })
    const { user, calls } = renderAt('/game/g1', serve(banning(), { 'PUT /api/games/g1/players/p1/ban': declined }))
    await user.click(await screen.findByRole('button', { name: 'Do not ban' }))
    expect(
      await screen.findByText('You have decided not to ban, so you will have priority when factions are assigned. You can change this until the last player has decided.'),
    ).toBeTruthy()
    expect(body(calls, '/api/games/g1/players/p1/ban')).toEqual({ factionId: null })
  })

  it('warns the last player that deciding reveals the bans', async () => {
    renderAt('/game/g1', serve(banning({ players: seated((i) => ({ submitted: i !== 0 })) })))
    expect(await screen.findByText('You are the last player to decide. Your decision reveals the bans and cannot be changed.')).toBeTruthy()
  })

  it('shows nobody else’s ban while bans are hidden', async () => {
    const leaky = banning({ players: seated((i) => ({ submitted: i === 1 || i === 3, ban: i === 2 ? { factionId: 'winnu', byOrganiser: false } : null })) })
    renderAt('/game/g1', serve(leaky))
    const bans = within(await screen.findByRole('region', { name: 'Bans' }))
    expect(screen.queryByText(/Banned by/)).toBeNull()
    expect(screen.queryByText('1 faction banned')).toBeNull()
    expect(bans.getByRole('button', { name: 'Winnu' }).getAttribute('aria-disabled')).toBeNull()
  })
})

describe('ranking', () => {
  it('says what to do, how many to rank, and whether the player has priority', async () => {
    renderAt('/game/g1', serve(ranking()))
    const factions = within(await screen.findByRole('region', { name: 'Choose factions' }))
    expect(
      factions.getByText('Rank at least four factions, starting with the one you most want to play. Factions are assigned once every player has submitted a ranking.'),
    ).toBeTruthy()
    expect(factions.getByText('You did not ban a faction, so you have priority.')).toBeTruthy()
  })

  it('tells a player who banned, and a player who joined late, where they stand', async () => {
    const banned = ranking({ players: seated((i) => ({ ban: { factionId: i === 0 ? 'winnu' : null, byOrganiser: false } })) })
    renderAt('/game/g1', serve(banned))
    expect(await screen.findByText('You banned a faction, so players who did not ban are assigned their factions before you.')).toBeTruthy()
  })

  it('tells a player who joined after the bans that they are last in priority', async () => {
    const late = ranking({ me: mine(), players: seated((i) => (i === 0 ? { joinedAfterBans: true } : { ban: { factionId: null, byOrganiser: false } })) })
    renderAt('/game/g1', serve(late))
    expect(await screen.findByText('You joined after the bans were revealed, so you are last in priority.')).toBeTruthy()
    expect(screen.queryByText(/so you have priority/)).toBeNull()
  })

  it('asks for three factions in a game of three', async () => {
    renderAt('/game/g1', serve(ranking({ minimumRanking: 3, players: seated().slice(0, 3) })))
    expect(await screen.findByText(/^Rank at least three factions/)).toBeTruthy()
  })

  it('keeps banned factions in view but out of reach', async () => {
    renderAt('/game/g1', serve(ranking()))
    const letnev = within(await screen.findByRole('region', { name: 'Choose factions' })).getByRole('button', { name: 'Barony of Letnev, banned' })
    expect(letnev.getAttribute('aria-disabled')).toBe('true')
  })

  it('builds a ranking, reorders it and submits it', async () => {
    const list = ['nomad', 'emirates-of-hacan', 'federation-of-sol', 'winnu']
    const submitted = ranking({ me: mine({ ban: { factionId: null }, ranking: list }) })
    const { user, calls } = renderAt('/game/g1', serve(ranking(), { 'PUT /api/games/g1/players/p1/ranking': submitted }))
    const factions = within(await screen.findByRole('region', { name: 'Choose factions' }))
    expect((factions.getByRole('button', { name: 'Rank 4 more factions' }) as HTMLButtonElement).disabled).toBe(true)
    for (const name of ['Emirates of Hacan', 'Nomad', 'Federation of Sol', 'Winnu', 'Arborec']) {
      await user.click(factions.getByRole('button', { name }))
    }
    expect(factions.getByRole('button', { name: 'Nomad, in your ranking' }).getAttribute('aria-disabled')).toBe('true')
    await user.click(factions.getByRole('button', { name: 'Move Nomad up' }))
    await user.click(factions.getByRole('button', { name: 'Remove Arborec' }))
    const ranked = within(factions.getByRole('list', { name: 'Your ranking' })).getAllByRole('listitem')
    expect(ranked.map((item) => item.getAttribute('aria-label'))).toEqual(['1: Nomad', '2: Emirates of Hacan', '3: Federation of Sol', '4: Winnu'])
    await user.click(factions.getByRole('button', { name: 'Submit my ranking' }))
    expect(await screen.findByText('Your ranking has been submitted. You can change it until the last player has submitted theirs.')).toBeTruthy()
    expect(body(calls, '/api/games/g1/players/p1/ranking')).toEqual({ factionIds: list, colourIds: [] })
    await user.click(screen.getByRole('button', { name: 'Change my ranking' }))
    expect(within(step('Choose factions').getByRole('list', { name: 'Your ranking' })).getAllByRole('listitem')).toHaveLength(4)
  })

  it('keeps keyboard focus on the ranking after an item reaches the top or is removed', async () => {
    const { user } = renderAt('/game/g1', serve(ranking()))
    const factions = within(await screen.findByRole('region', { name: 'Choose factions' }))
    for (const name of ['Emirates of Hacan', 'Nomad', 'Winnu']) await user.click(factions.getByRole('button', { name }))
    await user.click(factions.getByRole('button', { name: 'Move Nomad up' }))
    expect(document.activeElement).toBe(factions.getByRole('button', { name: 'Move Nomad down' }))
    await user.click(factions.getByRole('button', { name: 'Move Nomad down' }))
    await user.click(factions.getByRole('button', { name: 'Move Nomad down' }))
    expect(document.activeElement).toBe(factions.getByRole('button', { name: 'Move Nomad up' }))
    await user.click(factions.getByRole('button', { name: 'Remove Winnu' }))
    expect(document.activeElement).toBe(factions.getByRole('button', { name: 'Remove Nomad' }))
    await user.click(factions.getByRole('button', { name: 'Remove Emirates of Hacan' }))
    expect(document.activeElement).toBe(factions.getByRole('button', { name: 'Remove Nomad' }))
  })

  it('says when the factions cannot be loaded, and loads them again on request', async () => {
    let working = false
    const { user } = renderAt('/game/g1', {
      ...serve(ranking()),
      'GET /api/catalogue': () => (working ? catalogue : refuse(500, 'The factions did not load.')),
    })
    expect(await screen.findByText('The factions did not load.')).toBeTruthy()
    working = true
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('button', { name: 'Nomad' })).toBeTruthy()
  })

  it('ranks colours too when players choose their colours', async () => {
    const game = ranking({ colourMode: 'players' })
    const { user, calls } = renderAt('/game/g1', serve(game, { 'PUT /api/games/g1/players/p1/ranking': game }))
    const factions = within(await screen.findByRole('region', { name: 'Choose factions' }))
    expect(factions.getByText('Rank the colours you would like, starting with the one you want most. This is optional.')).toBeTruthy()
    for (const name of ['Nomad', 'Emirates of Hacan', 'Federation of Sol', 'Winnu']) await user.click(factions.getByRole('button', { name }))
    await user.click(factions.getByRole('button', { name: 'Add Purple' }))
    await user.click(factions.getByRole('button', { name: 'Add Blue' }))
    await user.click(factions.getByRole('button', { name: 'Submit my ranking' }))
    await waitFor(() =>
      expect(body(calls, '/api/games/g1/players/p1/ranking')).toMatchObject({ colourIds: ['purple', 'blue'] }),
    )
  })

  it('warns the last player that submitting assigns the factions', async () => {
    renderAt('/game/g1', serve(ranking({ players: seated((i) => ({ submitted: i !== 0, ban: { factionId: null, byOrganiser: false } })) })))
    expect(await screen.findByText('You are the last player to submit. Your ranking assigns the factions and cannot be changed.')).toBeTruthy()
  })

  it('shows the bans once they are revealed, without naming who did not ban', async () => {
    const { user } = renderAt('/game/g1', serve(ranking({ removedPlayersBans: ['winnu'] })))
    await user.click(await screen.findByRole('button', { name: /Bans/ }))
    const bans = step('Bans')
    expect(bans.getByText('Banned by Marcus')).toBeTruthy()
    expect(bans.getByText('Banned by Priya')).toBeTruthy()
    expect(bans.getByText('Banned by a player who has left the game')).toBeTruthy()
    expect(bans.getByText('4 players did not ban.')).toBeTruthy()
    expect(screen.getByText('3 factions banned')).toBeTruthy()
  })
})

describe('choosing from what is left', () => {
  const result = (factionId: string | null, rankReceived: number | null, priorityPosition: number) => ({
    factionId,
    colourId: null,
    rankReceived,
    drawPosition: priorityPosition,
    priorityPosition,
    byOrganiser: false,
  })
  const taken = ['nomad', 'emirates-of-hacan', 'federation-of-sol', 'winnu', 'titans-of-ul']
  const leftover = (turn: string, changes: Partial<View> = {}) =>
    view({
      stage: 'leftover',
      turnPlayerId: turn,
      factionIds: pool.filter((id) => !taken.includes(id)),
      me: mine({ ban: { factionId: null }, ranking: taken.slice(0, 4) }),
      players: seated((i) => ({ result: i === 0 ? result(null, null, 6) : result(taken[i - 1]!, i, i), ban: { factionId: null, byOrganiser: false } })),
      ...changes,
    })

  it('lets the player whose turn it is choose any faction that is left, once', async () => {
    const { user, calls } = renderAt('/game/g1', serve(leftover('p1'), { 'PUT /api/games/g1/players/p1/pick': leftover('p1') }))
    const factions = within(await screen.findByRole('region', { name: 'Choose factions' }))
    expect(factions.getByText('Every faction you ranked has been assigned to another player. Choose any faction that has not been assigned.')).toBeTruthy()
    expect(factions.getByText('This choice cannot be changed.')).toBeTruthy()
    expect(factions.getByRole('button', { name: 'Nomad, assigned to Marcus' }).getAttribute('aria-disabled')).toBe('true')
    await user.click(factions.getByRole('button', { name: 'Arborec' }))
    await user.click(factions.getByRole('button', { name: 'Choose the Arborec' }))
    await waitFor(() => expect(body(calls, '/api/games/g1/players/p1/pick')).toEqual({ factionId: 'arborec', colourIds: [] }))
  })

  it('shows everyone else the factions assigned so far', async () => {
    renderAt('/game/g1', serve(leftover('p1', { me: mine({ playerId: 'p2', ban: { factionId: null }, ranking: taken.slice(0, 4) }) })))
    const factions = within(await screen.findByRole('region', { name: 'Choose factions' }))
    expect(factions.getByText('One player is choosing from the factions that are left. The rest have been assigned.')).toBeTruthy()
    const rows = within(factions.getByRole('list', { name: 'Factions assigned' })).getAllByRole('listitem')
    expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual([
      'Marcus: the Nomad, 1st choice',
      'Priya: the Emirates of Hacan, 2nd choice',
      'Rachel: the Federation of Sol, 3rd choice',
      'Thomas: the Winnu, 4th choice',
      'Georgia: the Titans of Ul, 5th choice',
      'Hannah: choosing now',
    ])
    expect(screen.getByText('Waiting for one player')).toBeTruthy()
  })
})

describe('the organiser while one player chooses from what is left', () => {
  it('can choose for the player whose turn it is', async () => {
    const result = (factionId: string | null, place: number) => ({ factionId, colourId: null, rankReceived: factionId ? place : null, drawPosition: place, priorityPosition: place, byOrganiser: false })
    const game = view({
      isOrganiser: true,
      stage: 'leftover',
      turnPlayerId: 'p1',
      factionIds: ['arborec', 'winnu'],
      players: seated((i) => ({ result: i === 0 ? result(null, 6) : result(['nomad', 'empyrean', 'argent-flight', 'titans-of-ul', 'nekro-virus'][i - 1]!, i) })),
    })
    const { user, calls } = renderAt('/game/g1', { ...organiser, ...serve(game, { 'GET /api/games/g1/links': { links: [] }, 'PUT /api/games/g1/players/p1/pick': game }) })
    const factions = within(await screen.findByRole('region', { name: 'Choose factions' }))
    await user.click(factions.getByRole('button', { name: 'Enter for Hannah' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Choose for Hannah' }))
    await user.click(dialog.getByRole('button', { name: 'Winnu' }))
    await user.click(dialog.getByRole('button', { name: 'Choose the Winnu' }))
    await waitFor(() => expect(body(calls, '/api/games/g1/players/p1/pick')).toEqual({ factionId: 'winnu', colourIds: [] }))
  })
})

describe('the organiser during ban and rank', () => {
  it('shows how many players have decided and enters a decision for one who has not', async () => {
    const game = banning({ isOrganiser: true, me: null })
    const { user, calls } = renderAt('/game/g1', { ...organiser, ...serve(game, { 'GET /api/games/g1/links': { links: [] }, 'PUT /api/games/g1/players/p1/ban': game }) })
    const bans = within(await screen.findByRole('region', { name: 'Bans' }))
    expect(bans.getByText('2 of 6 players have decided whether to ban.')).toBeTruthy()
    const chips = within(bans.getByRole('list', { name: 'Players' })).getAllByRole('listitem')
    expect(chips.map((chip) => chip.getAttribute('aria-label'))).toEqual([
      'Hannah, still to decide',
      'Marcus, decided',
      'Priya, still to decide',
      'Rachel, decided',
      'Thomas, still to decide',
      'Georgia, still to decide',
    ])
    expect(bans.queryByRole('button', { name: 'Enter for Marcus' })).toBeNull()
    await user.click(bans.getByRole('button', { name: 'Enter for Hannah' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Enter a decision for Hannah' }))
    await user.click(dialog.getByRole('button', { name: 'Winnu' }))
    await user.click(dialog.getByRole('button', { name: 'Ban the Winnu' }))
    await waitFor(() => expect(body(calls, '/api/games/g1/players/p1/ban')).toEqual({ factionId: 'winnu' }))
  })

  it('shows an organiser who is playing their own step with the progress beneath', async () => {
    const game = banning({ isOrganiser: true })
    renderAt('/game/g1', { ...organiser, ...serve(game, { 'GET /api/games/g1/links': { links: [] } }) })
    const bans = within(await screen.findByRole('region', { name: 'Bans' }))
    expect(bans.getByRole('button', { name: 'Do not ban' })).toBeTruthy()
    expect(bans.getByText('2 of 6 players have decided whether to ban.')).toBeTruthy()
    expect(bans.queryByRole('button', { name: 'Enter for Hannah' })).toBeNull()
  })
})

describe('faction tiles', () => {
  it('keeps the faction icon beside the selecting control, not inside it', async () => {
    const { user } = renderAt('/game/g1', serve(banning()))
    const bans = within(await screen.findByRole('region', { name: 'Bans' }))
    const option = bans.getByRole('button', { name: 'Barony of Letnev' })
    expect(option.querySelector('img')).toBeNull()
    expect(option.querySelector('[role="button"], button')).toBeNull()
    const icon = bans.getAllByRole('button', { name: /^About the Barony of Letnev/ })[0]!
    expect(option.contains(icon)).toBe(false)
    expect(option.parentElement!.contains(icon)).toBe(true)
    await user.click(option)
    expect(option.getAttribute('aria-pressed')).toBe('true')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('the last player to decide, when the organiser enters it', () => {
  it('warns that a ban decision reveals the bans', async () => {
    const game = banning({ isOrganiser: true, me: null, players: seated((i) => ({ submitted: i !== 0 })) })
    const { user } = renderAt('/game/g1', { ...organiser, ...serve(game, { 'GET /api/games/g1/links': { links: [] } }) })
    await user.click(await screen.findByRole('button', { name: 'Enter for Hannah' }))
    expect(
      within(screen.getByRole('dialog')).getByText('Hannah is the last player to decide. This decision reveals the bans and cannot be changed.'),
    ).toBeTruthy()
  })

  it('warns that a ranking assigns the factions', async () => {
    const game = ranking({ isOrganiser: true, me: null, players: seated((i) => ({ submitted: i !== 0, ban: { factionId: null, byOrganiser: false } })) })
    const { user } = renderAt('/game/g1', { ...organiser, ...serve(game, { 'GET /api/games/g1/links': { links: [] } }) })
    await user.click(await screen.findByRole('button', { name: 'Enter for Hannah' }))
    expect(
      within(screen.getByRole('dialog')).getByText('Hannah is the last player to submit. This ranking assigns the factions and cannot be changed.'),
    ).toBeTruthy()
  })
})

describe('the current step', () => {
  it('is enabled and open while the steps after it are disabled', async () => {
    renderAt('/game/g1', serve(banning()))
    const header = await screen.findByRole('button', { name: /Bans/ })
    expect(header.getAttribute('aria-disabled')).not.toBe('true')
    expect(header.getAttribute('aria-expanded')).toBe('true')
    const later = screen.getByRole('button', { name: /Choose factions/ })
    expect(later.hasAttribute('disabled') || later.getAttribute('aria-disabled') === 'true').toBe(true)
  })
})

describe('the organiser entering for another player', () => {
  it('shows a ranking form that does not speak to the player', async () => {
    const game = ranking({ isOrganiser: true, me: null, colourMode: 'players' })
    const { user } = renderAt('/game/g1', { ...organiser, ...serve(game, { 'GET /api/games/g1/links': { links: [] } }) })
    await user.click(await screen.findByRole('button', { name: 'Enter for Hannah' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Enter a ranking for Hannah' }))
    expect(dialog.getByRole('list', { name: 'Ranking' })).toBeTruthy()
    expect(dialog.getByText('Select a faction to add it to the ranking.')).toBeTruthy()
    expect(dialog.getByText('Rank the colours, starting with the one wanted most. This is optional.')).toBeTruthy()
    expect(dialog.getByRole('list', { name: 'Colours' })).toBeTruthy()
    await user.click(dialog.getByRole('button', { name: 'Nomad' }))
    expect(dialog.getByRole('button', { name: 'Nomad, in the ranking' }).getAttribute('aria-disabled')).toBe('true')
    expect(dialog.queryByText(/[Yy]our/)).toBeNull()
    expect(dialog.queryByRole('list', { name: /Your/ })).toBeNull()
  })

  it('shows a refusal only where the action was taken', async () => {
    const game = banning({ isOrganiser: true })
    const { user } = renderAt('/game/g1', {
      ...organiser,
      ...serve(game, { 'GET /api/games/g1/links': { links: [] }, 'PUT /api/games/g1/players/p3/ban': refuse(422, 'That decision was refused.') }),
    })
    const bans = within(await screen.findByRole('region', { name: 'Bans' }))
    await user.click(bans.getByRole('button', { name: 'Enter for Priya' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Enter a decision for Priya' }))
    await user.click(dialog.getByRole('button', { name: 'Do not ban' }))
    expect(await dialog.findByText('That decision was refused.')).toBeTruthy()
    await user.click(dialog.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.queryByText('That decision was refused.')).toBeNull()
  })

  it('closes the dialog when the player it is for has decided in the meantime', async () => {
    const before = banning({ isOrganiser: true, me: null })
    const after = banning({ isOrganiser: true, me: null, players: seated((i) => ({ submitted: i === 0 || i === 1 || i === 3 })) })
    let fetches = 0
    const { user, client } = renderAt('/game/g1', {
      ...organiser,
      ...serve(before, { 'GET /api/games/g1': () => (++fetches === 1 ? before : after), 'GET /api/games/g1/links': { links: [] } }),
    })
    await user.click(await screen.findByRole('button', { name: 'Enter for Hannah' }))
    expect(screen.getByRole('dialog', { name: 'Enter a decision for Hannah' })).toBeTruthy()
    await act(() => client.invalidateQueries({ queryKey: ['game', 'g1'] }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})
