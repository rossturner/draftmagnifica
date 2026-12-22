import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { player, view } from '../test/fixtures.ts'
import { reading, renderAt } from '../test/render.tsx'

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
        result: { factionId, colourId, kingId: null, homeId: null, rankReceived, drawPosition, priorityPosition, byOrganiser: false },
      })
    }),
    ...changes,
  })
const day = async () => within(await screen.findByRole('region', { name: 'Game day' }))

describe('game day', () => {
  it('tells a player their faction, colour and seat, and who is speaker', async () => {
    renderAt('/game/g1', { 'GET /api/games/g1': ready() })
    const step = await day()
    expect(step.getByText(reading('You are playing the Federation of Sol with the blue pieces, in seat 1. Priya is the speaker.'))).toBeTruthy()
    expect(step.getByText('This was your 2nd choice.')).toBeTruthy()
    expect(screen.getByText('Ready to play')).toBeTruthy()
  })

  it('lists the whole table by seat', async () => {
    renderAt('/game/g1', { 'GET /api/games/g1': ready() })
    const rows = within((await day()).getByRole('list', { name: 'Seats and factions' })).getAllByRole('listitem')
    expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual([
      'Seat 1: Hannah (you), the Federation of Sol, blue',
      'Seat 2: Marcus, the Naalu Collective, green',
      'Seat 3: Priya, the Xxcha Kingdom, orange, speaker',
      'Seat 4: Rachel, the Emirates of Hacan, yellow',
      'Seat 5: Thomas, the Titans of Ul, pink',
      'Seat 6: Georgia, the Nomad, purple',
    ])
  })

  it('explains how the factions were assigned, in the order players were served', async () => {
    const { user } = renderAt('/game/g1', { 'GET /api/games/g1': ready() })
    const step = await day()
    await user.click(step.getByRole('button', { name: 'Faction assignment' }))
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
})
