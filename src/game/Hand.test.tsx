import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { organiser, player, view } from '../test/fixtures.ts'
import { renderAt, type Served } from '../test/render.tsx'

type View = ReturnType<typeof view>
const hands = [
  ['emirates-of-hacan', 'argent-flight', 'winnu'],
  ['nomad', 'arborec', 'last-bastion'],
  ['federation-of-sol', 'empyrean', 'xxcha-kingdom'],
  ['naalu-collective', 'titans-of-ul', 'nekro-virus'],
]
const notAbout = /^(?!About )/
const picking = (changes: Partial<View> = {}, visible = true) =>
  view({
    method: 'dealt_sets',
    setSize: 3,
    setsVisible: visible,
    speakerMode: 'random',
    stage: 'picking',
    expansionIds: ['pok', 'te'],
    me: { playerId: 'p1', ban: null, ranking: null, colourRanking: [], set: hands[0]!, pick: null },
    players: view().players.slice(0, 4).map((p, i) => player(p.id, p.name, { seat: i + 1, submitted: i === 3, set: visible || i === 0 ? hands[i]! : null })),
    ...changes,
  })
const serve = (game: View, more: Served = {}): Served => ({ 'GET /api/games/g1': game, ...more })
const body = (calls: { method: string; path: string; body: unknown }[], path: string) =>
  calls.find((call) => call.method === 'PUT' && call.path === path)?.body

describe('choosing from a selection', () => {
  it('shows the player their factions to choose from and lets them choose one faction', async () => {
    const chosen = picking({ me: { ...picking().me!, pick: 'argent-flight' } })
    const { user, calls } = renderAt('/game/g1', serve(picking(), { 'PUT /api/games/g1/players/p1/pick': chosen }))
    const step = within(await screen.findByRole('region', { name: 'Choose your faction' }))
    expect(step.getByText('These are the factions you have been offered. Choose one of them to play.')).toBeTruthy()
    expect(step.getByText('The other players can see which factions you have been offered, but not which one you choose.')).toBeTruthy()
    const hand = within(step.getByRole('list', { name: 'Your factions to choose from' }))
    expect(hand.getAllByRole('button', { name: notAbout }).map((b) => b.getAttribute('aria-label'))).toEqual(['Emirates of Hacan', 'Argent Flight', 'Winnu'])
    expect((step.getByRole('button', { name: 'Choose a faction' }) as HTMLButtonElement).disabled).toBe(true)
    await user.click(hand.getByRole('button', { name: 'Argent Flight' }))
    await user.click(step.getByRole('button', { name: 'Choose the Argent Flight' }))
    expect(await screen.findByText('You have chosen the Argent Flight. You can change this until the last player has chosen.')).toBeTruthy()
    expect(body(calls, '/api/games/g1/players/p1/pick')).toEqual({ factionId: 'argent-flight', colourIds: [] })
    await user.click(screen.getByRole('button', { name: 'Change my choice' }))
    expect(screen.getByRole('button', { name: 'Argent Flight', pressed: true })).toBeTruthy()
  })

  it('shows what the other players have been offered when it is visible, and never a choice', async () => {
    renderAt('/game/g1', serve(picking()))
    const others = within(await screen.findByRole('list', { name: 'Factions offered to other players' })).getAllByRole('listitem')
    expect(others.map((item) => item.getAttribute('aria-label'))).toEqual(['Marcus', 'Priya', 'Rachel'])
    expect(within(others[0]!).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      'About the Nomad',
      'About the Arborec',
      'About Last Bastion',
    ])
    expect(screen.queryByText(/has chosen the/)).toBeNull()
    for (const item of others) {
      expect(within(item).getAllByRole('button')).toHaveLength(3)
      expect(item.textContent).toMatch(/^(Marcus|Priya|Rachel)$/)
    }
  })

  it('ranks colours and says how the order for colours is drawn', async () => {
    const game = picking({ colourMode: 'players' })
    const { user, calls } = renderAt('/game/g1', serve(game, { 'PUT /api/games/g1/players/p1/pick': game }))
    const step = within(await screen.findByRole('region', { name: 'Choose your faction' }))
    expect(step.getByText('This game has no priority order, so the order in which players get their colours is drawn at random.')).toBeTruthy()
    await user.click(step.getByRole('button', { name: 'Winnu' }))
    await user.click(step.getByRole('button', { name: 'Add Orange' }))
    await user.click(step.getByRole('button', { name: 'Choose the Winnu' }))
    await waitFor(() => expect(body(calls, '/api/games/g1/players/p1/pick')).toEqual({ factionId: 'winnu', colourIds: ['orange'] }))
  })
})

describe('the organiser during choose from a selection', () => {
  const links = { 'GET /api/games/g1/links': { links: [] } }

  it('chooses for a player from that player’s offered factions when they are visible', async () => {
    const game = picking({ isOrganiser: true, me: null })
    const { user, calls } = renderAt('/game/g1', { ...organiser, ...serve(game, { ...links, 'PUT /api/games/g1/players/p2/pick': game }) })
    const step = within(await screen.findByRole('region', { name: 'Choose your faction' }))
    expect(step.getByText('1 of 4 players has chosen.')).toBeTruthy()
    await user.click(step.getByRole('button', { name: 'Enter for Marcus' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Choose for Marcus' }))
    expect(dialog.getAllByRole('button', { name: notAbout }).slice(0, 3).map((b) => b.getAttribute('aria-label'))).toEqual(['Nomad', 'Arborec', 'Last Bastion'])
    await user.click(dialog.getByRole('button', { name: 'Arborec' }))
    await user.click(dialog.getByRole('button', { name: 'Choose the Arborec' }))
    await waitFor(() => expect(body(calls, '/api/games/g1/players/p2/pick')).toEqual({ factionId: 'arborec', colourIds: [] }))
  })

  it('is told to use a private window when what players are offered is hidden', async () => {
    const hidden = picking({ isOrganiser: true, me: null }, false)
    renderAt('/game/g1', { ...organiser, ...serve({ ...hidden, players: hidden.players.map((p) => ({ ...p, set: null })) }, links) })
    const step = within(await screen.findByRole('region', { name: 'Choose your faction' }))
    expect(step.getByText('The factions offered to each player are hidden. To choose for a player, open their link in a private window.')).toBeTruthy()
    expect(step.queryByRole('button', { name: /Enter for/ })).toBeNull()
  })
})
