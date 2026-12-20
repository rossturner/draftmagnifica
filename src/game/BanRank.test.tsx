import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { catalogue, organiser, player, view } from '../test/fixtures.ts'
import { enter, renderAt, type Served } from '../test/render.tsx'
import { latestSocket } from '../test/socket.ts'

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
  it('lists the factions by expansion and narrows them with a search', async () => {
    const { user } = renderAt('/game/g1', serve(banning()))
    const bans = within(await screen.findByRole('region', { name: 'Bans' }))
    expect(bans.getByRole('heading', { name: 'Base game' })).toBeTruthy()
    expect(bans.getByRole('heading', { name: 'Prophecy of Kings' })).toBeTruthy()
    expect(tiles(bans)).toHaveLength(pool.length)
    await enter(user, bans.getByRole('searchbox', { name: 'Search factions' }), 'nom')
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
})

describe('ranking', () => {
  it('keeps banned factions in view but out of reach', async () => {
    renderAt('/game/g1', serve(ranking()))
    const letnev = within(await screen.findByRole('region', { name: 'Choose factions' })).getByRole('button', { name: 'Barony of Letnev, banned' })
    expect(letnev.getAttribute('aria-disabled')).toBe('true')
  })

  it('builds a ranking with colours, reorders it and submits it', async () => {
    const list = ['nomad', 'emirates-of-hacan', 'federation-of-sol', 'winnu']
    const submitted = ranking({ colourMode: 'players', me: mine({ ban: { factionId: null }, ranking: list, colourRanking: ['purple', 'blue'] }) })
    const { user, calls } = renderAt('/game/g1', serve(ranking({ colourMode: 'players' }), { 'PUT /api/games/g1/players/p1/ranking': submitted }))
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
    await user.click(factions.getByRole('button', { name: 'Add Purple' }))
    await user.click(factions.getByRole('button', { name: 'Add Blue' }))
    await user.click(factions.getByRole('button', { name: 'Submit my ranking' }))
    expect(await screen.findByText('Your ranking has been submitted. You can change it until the last player has submitted theirs.')).toBeTruthy()
    expect(body(calls, '/api/games/g1/players/p1/ranking')).toEqual({ factionIds: list, colourIds: ['purple', 'blue'] })
    await user.click(screen.getByRole('button', { name: 'Change my ranking' }))
    expect(within(step('Choose factions').getByRole('list', { name: 'Your ranking' })).getAllByRole('listitem')).toHaveLength(4)
  })

  it('submits a ranking without colours when players do not choose them', async () => {
    const list = ['nomad', 'winnu', 'arborec', 'empyrean']
    const submitted = ranking({ me: mine({ ban: { factionId: null }, ranking: list }) })
    const { user, calls } = renderAt('/game/g1', serve(ranking(), { 'PUT /api/games/g1/players/p1/ranking': submitted }))
    const factions = within(await screen.findByRole('region', { name: 'Choose factions' }))
    for (const name of ['Nomad', 'Winnu', 'Arborec', 'Empyrean']) await user.click(factions.getByRole('button', { name }))
    await user.click(factions.getByRole('button', { name: 'Submit my ranking' }))
    await waitFor(() => expect(body(calls, '/api/games/g1/players/p1/ranking')).toEqual({ factionIds: list, colourIds: [] }))
  })

  it('keeps an unfinished ranking when the game changes', async () => {
    let fetched = 0
    const { user } = renderAt('/game/g1', serve({} as View, { 'GET /api/games/g1': () => ranking({ version: ++fetched, title: fetched > 1 ? 'Renamed' : 'Solstice Showdown' }) }))
    const factions = within(await screen.findByRole('region', { name: 'Choose factions' }))
    for (const name of ['Arborec', 'Winnu']) await user.click(factions.getByRole('button', { name }))
    act(() => latestSocket().open())
    act(() => latestSocket().receive({ build: 'test', version: 2, kind: 'changed' }))
    await screen.findByRole('heading', { level: 1, name: 'Renamed' })
    const ranked = within(step('Choose factions').getByRole('list', { name: 'Your ranking' })).getAllByRole('listitem')
    expect(ranked.map((item) => item.getAttribute('aria-label'))).toEqual(['1: Arborec', '2: Winnu'])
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
})

describe('the organiser entering for another player', () => {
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
