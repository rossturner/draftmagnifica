import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { organiser, player, view } from '../test/fixtures.ts'
import { renderAt } from '../test/render.tsx'

type View = ReturnType<typeof view>
const got: [faction: string, rank: number | null, draw: number, priority: number, colour: string][] = [
  ['federation-of-sol', 2, 2, 2, 'blue'],
  ['naalu-collective', 3, 5, 5, 'green'],
  ['xxcha-kingdom', null, 6, 6, 'orange'],
  ['emirates-of-hacan', 1, 1, 1, 'yellow'],
  ['titans-of-ul', 1, 4, 4, 'pink'],
  ['nomad', 1, 3, 3, 'purple'],
]
const lists = [
  ['emirates-of-hacan', 'federation-of-sol', 'naalu-collective', 'nekro-virus'],
  ['emirates-of-hacan', 'federation-of-sol', 'naalu-collective', 'empyrean'],
  ['nomad', 'emirates-of-hacan', 'federation-of-sol', 'titans-of-ul'],
  ['emirates-of-hacan', 'nomad', 'federation-of-sol', 'winnu'],
  ['titans-of-ul', 'nomad', 'winnu', 'arborec'],
  ['nomad', 'emirates-of-hacan', 'argent-flight', 'arborec'],
]
const ready = (changes: Partial<View> = {}) =>
  view({
    stage: 'ready',
    speakerPlayerId: 'p3',
    me: { playerId: 'p1', ban: { factionId: null }, ranking: lists[0]!, colourRanking: [], set: [], pick: null },
    players: view().players.map((p, i) => {
      const [factionId, rankReceived, drawPosition, priorityPosition, colourId] = got[i]!
      return player(p.id, p.name, {
        seat: i + 1,
        ban: { factionId: i === 1 ? 'barony-of-letnev' : null, byOrganiser: false },
        ranking: { factionIds: lists[i]!, byOrganiser: false },
        result: { factionId, colourId, rankReceived, drawPosition, priorityPosition, byOrganiser: false },
      })
    }),
    ...changes,
  })
const day = async () => within(await screen.findByRole('region', { name: 'Game day' }))

describe('game day', () => {
  it('tells a player their faction, colour and seat, and who is speaker', async () => {
    renderAt('/game/g1', { 'GET /api/games/g1': ready() })
    const step = await day()
    expect(step.getByText('You are playing the Federation of Sol with the blue pieces, in seat 1. Priya is the speaker.')).toBeTruthy()
    expect(step.getByText('This was your 2nd choice.')).toBeTruthy()
    expect(screen.getByText('Ready to play')).toBeTruthy()
  })

  it('says so when the player is the speaker, or chose from what was left', async () => {
    renderAt('/game/g1', { 'GET /api/games/g1': ready({ me: { ...ready().me!, playerId: 'p3', ranking: lists[2]! } }) })
    const step = await day()
    expect(step.getByText('You are playing the Xxcha Kingdom with the orange pieces, in seat 3. You are the speaker.')).toBeTruthy()
    expect(step.getByText('You chose this from the factions that were left.')).toBeTruthy()
  })

  it.each([
    ['table', 'The speaker will be decided at the table.'],
    ['organiser', 'The speaker has not been chosen yet.'],
  ] as const)('says where the speaker stands when it is %s', async (speakerMode, sentence) => {
    renderAt('/game/g1', { 'GET /api/games/g1': ready({ speakerMode, speakerPlayerId: null }) })
    expect((await day()).getByText(`You are playing the Federation of Sol with the blue pieces, in seat 1. ${sentence}`)).toBeTruthy()
  })

  it('lists the whole table by seat', async () => {
    renderAt('/game/g1', { 'GET /api/games/g1': ready() })
    const rows = within((await day()).getByRole('list', { name: 'The table' })).getAllByRole('listitem')
    expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual([
      'Seat 1: Hannah (you), the Federation of Sol, blue',
      'Seat 2: Marcus, the Naalu Collective, green',
      'Seat 3: Priya, the Xxcha Kingdom, orange, speaker',
      'Seat 4: Rachel, the Emirates of Hacan, yellow',
      'Seat 5: Thomas, the Titans of Ul, pink',
      'Seat 6: Georgia, the Nomad, purple',
    ])
  })

  it('shows each seat’s faction, colour and the speaker around the table', async () => {
    renderAt('/game/g1', { 'GET /api/games/g1': ready() })
    const seats = within(await screen.findByRole('list', { name: 'Seats' })).getAllByRole('listitem')
    expect(seats[0]!.getAttribute('aria-label')).toBe('Seat 1: Hannah (you), the Federation of Sol, blue')
    expect(seats[2]!.getAttribute('aria-label')).toBe('Seat 3: Priya, the Xxcha Kingdom, orange, speaker')
  })

  it('explains how the factions were assigned, in the order players were served', async () => {
    const { user } = renderAt('/game/g1', { 'GET /api/games/g1': ready() })
    const step = await day()
    await user.click(step.getByRole('button', { name: 'How the factions were assigned' }))
    expect(
      step.getByText(
        'The players were drawn in a random order. Players who did not ban were then moved ahead of players who did. In that order, each player was assigned the highest faction on their ranking that had not already been assigned. Players who joined after the bans came after everyone else. A player whose ranked factions had all been assigned chose from the factions that were left.',
      ),
    ).toBeTruthy()
    expect(step.getByText('The speaker token went to the player who got their lowest choice. If several players shared the lowest choice, the token went to the one drawn latest.')).toBeTruthy()
    const rows = within(step.getByRole('list', { name: 'Order of assignment' })).getAllByRole('listitem')
    expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual([
      '1: Rachel, did not ban',
      '2: Hannah, did not ban',
      '3: Georgia, did not ban',
      '4: Thomas, did not ban',
      '5: Marcus, banned the Barony of Letnev',
      '6: Priya, did not ban',
    ])
    const hannah = within(rows[1]!).getAllByRole('button').map((b) => b.getAttribute('aria-label'))
    expect(hannah).toEqual(['About the Emirates of Hacan', 'About the Federation of Sol', 'About the Naalu Collective', 'About the Nekro Virus'])
    expect(within(rows[1]!).getByText('Assigned their 2nd choice')).toBeTruthy()
    expect(within(rows[1]!).getByText('2nd in the draw')).toBeTruthy()
    expect(within(rows[5]!).getByText('Chose from the factions that were left')).toBeTruthy()
  })

  it('says how a player who joined after the bans was served', async () => {
    const late = ready()
    const game = {
      ...late,
      players: late.players.map((p, i) => (i === 2 ? { ...p, joinedAfterBans: true, ban: null } : p)),
    }
    const { user } = renderAt('/game/g1', { 'GET /api/games/g1': game })
    const step = await day()
    await user.click(step.getByRole('button', { name: 'How the factions were assigned' }))
    const rows = within(step.getByRole('list', { name: 'Order of assignment' })).getAllByRole('listitem')
    expect(rows[5]!.getAttribute('aria-label')).toBe('6: Priya, joined after the bans')
    expect(within(rows[5]!).getByText('joined after the bans')).toBeTruthy()
    expect(within(rows[5]!).queryByText('did not ban')).toBeNull()
  })

  it.each([
    ['random', 'The speaker was chosen at random.'],
    ['organiser', 'The speaker was chosen by the organiser.'],
  ] as const)('explains a speaker that was %s', async (speakerMode, sentence) => {
    const { user } = renderAt('/game/g1', { 'GET /api/games/g1': ready({ speakerMode }) })
    const step = await day()
    await user.click(step.getByRole('button', { name: 'How the factions were assigned' }))
    expect(step.getByText(sentence)).toBeTruthy()
  })

  it('says the speaker will be decided at the table when that is the setting', async () => {
    const { user } = renderAt('/game/g1', { 'GET /api/games/g1': ready({ speakerMode: 'table', speakerPlayerId: null }) })
    const step = await day()
    await user.click(step.getByRole('button', { name: 'How the factions were assigned' }))
    expect(step.getAllByText('The speaker will be decided at the table.')).toHaveLength(1)
  })

  it('shows an organiser who is not playing the table without a faction of their own', async () => {
    renderAt('/game/g1', { ...organiser, 'GET /api/games/g1': ready({ isOrganiser: true, me: null }), 'GET /api/games/g1/links': { links: [] } })
    const step = await day()
    expect(step.getByRole('list', { name: 'The table' })).toBeTruthy()
    expect(step.queryByText(/You are playing/)).toBeNull()
  })

  it('says where the speaker stands in the explanation when nobody is speaker yet', async () => {
    const { user } = renderAt('/game/g1', { 'GET /api/games/g1': ready({ speakerMode: 'organiser', speakerPlayerId: null }) })
    const step = await day()
    await user.click(step.getByRole('button', { name: 'How the factions were assigned' }))
    expect(step.getByText('The speaker has not been chosen yet.')).toBeTruthy()
    expect(step.queryByText('The speaker was chosen by the organiser.')).toBeNull()
  })

  it.each([
    ['faction', false],
    ['players', true],
  ] as const)('explains a choose from a selection game without rankings, colour mode %s', async (colourMode, colours) => {
    const hand = ready({ method: 'dealt_sets', setSize: 3, setsVisible: true, speakerMode: 'random', colourMode })
    const game = { ...hand, players: hand.players.map((p) => ({ ...p, ban: null, ranking: null, result: { ...p.result!, rankReceived: null, drawPosition: null, priorityPosition: null } })) }
    const { user } = renderAt('/game/g1', { 'GET /api/games/g1': game })
    const step = await day()
    expect(step.getByText('You are playing the Federation of Sol with the blue pieces, in seat 1. Priya is the speaker.')).toBeTruthy()
    expect(step.queryByText(/choice\.$/)).toBeNull()
    expect(step.queryByText('You chose this from the factions that were left.')).toBeNull()
    await user.click(step.getByRole('button', { name: 'How the factions were assigned' }))
    expect(step.getByText('Each player chose one of the factions they were offered.')).toBeTruthy()
    expect(!!step.queryByText(/^Colours were then given out/)).toBe(colours)
    expect(step.queryByRole('list', { name: 'Order of assignment' })).toBeNull()
  })

  it('opens the game day step when it is the current step', async () => {
    renderAt('/game/g1', { 'GET /api/games/g1': ready() })
    await day()
    const header = screen.getByRole('button', { name: /Game day/ })
    expect(header.getAttribute('aria-expanded')).toBe('true')
    expect(header.hasAttribute('disabled') || header.getAttribute('aria-disabled') === 'true').toBe(false)
  })
})
