import { describe, expect, it } from 'vitest'
import type { Actor } from '../../worker/draft/game.ts'
import { addPlayer, assignFaction, restartDraft, setSeats, setSpeaker, updateSettings } from '../../worker/draft/game.ts'
import type { Game } from '../../worker/draft/model.ts'
import { viewGame } from '../../worker/draft/view.ts'
import { kingById, referenceById, referenceDeck } from '../../worker/twilight/cards.ts'
import { assignCards, keepReference, keptBy, referenceTable } from '../../worker/twilight/draft.ts'
import { startPlay } from '../../worker/play/actions.ts'
import { viewScreen } from '../../worker/play/view.ts'
import { passing } from '../../worker/twilight/passing.ts'
import { as, assignAll, begun, catalogue, failure, keepAll, kingIds, organiser, seeded, twilight } from './support.ts'
import { readyToStart } from './splicing.ts'

const priorityOf = (game: Game, id: string) => referenceById.get(game.twilightState!.assignments[id]!.priority)!.priority
const bySeat = (game: Game) => [...game.players].sort((a, b) => a.seat - b.seat)

describe('setting up', () => {
  it('needs Thunder’s Edge and 3 to 8 players', () => {
    expect(failure(() => twilight(6, { expansionIds: ['pok'] })).code).toBe('invalid')
    expect(failure(() => twilight(9)).code).toBe('invalid')
    expect(twilight(3, { expansionIds: ['te'] }).players).toHaveLength(3)
  })

  it('deals only cards from the game’s expansions, and one from each third of the numbers when spread evenly', () => {
    const plain = begun(6, { expansionIds: ['te'], twilight: { dealing: 'random', packCount: null } })
    expect(plain.twilightState!.hands.flat().every((id) => referenceById.get(id)!.expansion !== 'pok')).toBe(true)
    const deck = referenceDeck(['pok', 'te'])
    const third = (id: string) => Math.floor(deck.findIndex((c) => c.factionId === id) / (deck.length / 3))
    for (const hand of begun(8, { twilight: { dealing: 'even', packCount: null } }).twilightState!.hands) expect(hand.map(third).sort()).toEqual([0, 1, 2])
  })
})

describe('choosing reference cards', () => {
  it('counts a player’s choice for everyone to see, even once they hold their next cards', () => {
    const started = begun()
    const { order, hands } = started.twilightState!
    const [first, second] = order as [string, string]
    const once = keepReference(started, as(first), { card: hands[0]![0]!, held: 0 })
    const twice = keepReference(once, as(second), { card: hands[1]![0]!, held: 0 })
    const seen = viewGame(twice, organiser, catalogue).twilight!
    expect(seen.choosing).toContain(second)
    expect(seen.keptCounts).toEqual(Object.fromEntries(order.map((id) => [id, id === first || id === second ? 1 : 0])))
  })

  it('refuses a card that is not in the player’s hand, a second click, and anyone choosing for another player', () => {
    const game = begun()
    const now = passing(referenceTable(game), [])
    const [first, second] = now.choosing as [string, string]
    expect(failure(() => keepReference(game, as(first), { card: now.handOf(second)![0]!, held: 0 })).code).toBe('conflict')
    expect(failure(() => keepReference(game, organiser, { card: now.handOf(first)![0]!, held: 0 })).code).toBe('forbidden')
    const once = keepReference(game, as(first), { card: now.handOf(first)![0]!, held: 0 })
    expect(failure(() => keepReference(once, as(first), { card: now.handOf(first)![1]!, held: 0 })).code).toBe('conflict')
  })

  it('shows a hand and kept cards only to their owner, and to everyone who has a choice to make', () => {
    let game = begun()
    const [me] = passing(referenceTable(game), []).choosing as [string]
    const hand = passing(referenceTable(game), []).handOf(me)!
    game = keepReference(game, as(me), { card: hand[0]!, held: 0 })
    expect(viewGame(game, as(me), catalogue).twilight!.me!.kept.map((k) => k.card)).toEqual([hand[0]])
    for (const actor of [organiser, as(game.players.find((p) => p.id !== me && passing(referenceTable(game), game.twilightState!.keeps).nextAfter(me) !== p.id)!.id)]) {
      const seen = viewGame(game, actor, catalogue)
      expect(JSON.stringify(seen.twilight)).not.toContain(`"${hand[0]}"`)
      expect(seen.twilight!.choosing).toEqual(passing(referenceTable(game), game.twilightState!.keeps).choosing)
    }
  })
})

describe('the reveal', () => {
  it('seats players by priority number, lowest first and speaker, and gives out Kings from the last seat down', () => {
    const game = assignAll(keepAll(begun()))
    const seated = bySeat(game)
    expect(game.stage).toBe('ready')
    expect(seated.map((p) => priorityOf(game, p.id))).toEqual(seated.map((p) => priorityOf(game, p.id)).sort((a, b) => a - b))
    expect(game.speakerPlayerId).toBe(seated[0]!.id)
    expect(seated.map((p) => p.result!.kingId)).toEqual(kingIds.slice(0, 6).reverse())
    expect(seated.every((p) => p.result!.colourId === kingById.get(p.result!.kingId!)!.colour && p.result!.factionId === null)).toBe(true)
  })

  it('uses a home nobody holds for the Council Keleres', () => {
    for (let seed = 1; seed <= 30; seed++) {
      let game = keepAll(begun(6, { expansionIds: ['te'] }, seed))
      const owner = game.players.find((p) => keptBy(game, p.id).includes('council-keleres'))
      if (!owner) continue
      const held = game.players.flatMap((p) => [...keptBy(game, p.id)])
      for (const p of game.players) {
        const cards = [...keptBy(game, p.id)].sort((a, b) => Number(b === 'council-keleres') - Number(a === 'council-keleres')) as [string, string, string]
        game = assignCards(game, as(p.id), { home: cards[0], priority: cards[1], units: cards[2] }, kingIds, seeded(seed))
      }
      const home = game.players.find((p) => p.id === owner.id)!.result!.homeId!
      expect(held).not.toContain(home)
      expect(referenceDeck(['te']).some((c) => c.factionId === home)).toBe(true)
      return
    }
    throw new Error('No seed dealt the Council Keleres.')
  })

  it('lets a player change their mind until the last player submits, and hides every choice until then', () => {
    const kept = keepAll(begun())
    const [a, b] = kept.players as [Game['players'][number], Game['players'][number]]
    const [x, y, z] = keptBy(kept, a.id) as [string, string, string]
    let game = assignCards(kept, as(a.id), { priority: x, home: y, units: z }, kingIds, seeded())
    game = assignCards(game, as(a.id), { priority: z, home: y, units: x }, [...kingIds].reverse(), seeded())
    expect(viewGame(game, as(a.id), catalogue).twilight!.me).toMatchObject({ assigned: { priority: z }, kingIds: [...kingIds].reverse() })
    for (const actor of [organiser, as(b.id)]) {
      const seen = viewGame(game, actor, catalogue).twilight!
      expect(seen.submitted).toEqual([a.id])
      expect(seen.revealed).toBeNull()
      expect([x, y, z].some((card) => JSON.stringify(seen).includes(`"${card}"`))).toBe(false)
    }
    const done = assignAll(game)
    expect(viewGame(done, organiser, catalogue).twilight!.revealed![b.id]).toBeDefined()
    expect(viewGame(done, organiser, catalogue).twilight!.me).toBeNull()
    expect(failure(() => assignCards(done, as(a.id), { priority: x, home: y, units: z }, kingIds, seeded())).code).toBe('conflict')
  })

  it('sends a King ranking only to its owner, before the reveal and after it', () => {
    const kept = keepAll(begun())
    const [a, b] = kept.players as [Game['players'][number], Game['players'][number]]
    const ownRanking = (index: number) => [...kingIds.slice(index), ...kingIds.slice(0, index)]
    const rankingsIn = (g: Game, actor: Actor) => JSON.stringify(viewGame(g, actor, catalogue).twilight)
    const assign = (g: Game, id: string, index: number) => {
      const [priority, home, units] = keptBy(g, id) as [string, string, string]
      return assignCards(g, as(id), { priority, home, units }, ownRanking(index), seeded())
    }
    const early = assign(kept, a.id, 1)
    for (const actor of [organiser, as(b.id)]) expect(kingIds.some((king) => rankingsIn(early, actor).includes(`"${king}"`))).toBe(false)
    expect(rankingsIn(early, as(a.id))).toContain(JSON.stringify(ownRanking(1)))
    const done = kept.players.reduce((g, p, index) => (p.id === a.id ? g : assign(g, p.id, index + 1)), early)
    expect(done.stage).toBe('ready')
    kept.players.forEach((owner, index) => {
      for (const actor of [organiser, ...kept.players.map((p) => as(p.id))]) {
        const sees = rankingsIn(done, actor).includes(JSON.stringify(ownRanking(index + 1)))
        expect(sees).toBe(actor.playerId === owner.id)
      }
    })
  })

  it('refuses a card used twice, a card the player does not have, and too few Kings', () => {
    const game = keepAll(begun())
    const [a, b] = game.players as [Game['players'][number], Game['players'][number]]
    const [x, y, z] = keptBy(game, a.id) as [string, string, string]
    const other = keptBy(game, b.id)[0]!
    for (const [cards, ranked] of [[{ priority: x, home: x, units: y }, kingIds], [{ priority: other, home: y, units: z }, kingIds], [{ priority: x, home: y, units: z }, kingIds.slice(0, 5)]] as const) {
      expect(failure(() => assignCards(game, as(a.id), cards, [...ranked], seeded())).code).toBe('invalid')
    }
  })
})

it('refuses changes the mode decides for itself, and clears everything on a restart', () => {
  const game = assignAll(keepAll(begun()))
  const ids = game.players.map((p) => p.id)
  expect(failure(() => setSeats(game, ids)).code).toBe('conflict')
  expect(failure(() => setSpeaker(game, ids[0]!)).code).toBe('conflict')
  expect(failure(() => assignFaction(game, ids[0]!, 'base-1', catalogue)).code).toBe('conflict')
  expect(failure(() => addPlayer(game, 'Seventh', catalogue, seeded())).code).toBe('conflict')
  const again = restartDraft(game)
  expect(again.twilightState).toBeNull()
  expect(again.players.every((p) => p.result === null)).toBe(true)
})

describe('seats and speaker come only from the reveal', () => {
  it('sends no seat to anyone until the reveal, in the game view and on the shared screen', () => {
    const settings = { expansionIds: ['pok', 'te'], mode: 'twilight' as const, seatMode: 'manual' as const, twilight: { dealing: 'random' as const, packCount: null } }
    const early = [twilight(6, settings), begun(6, settings), keepAll(begun(6, settings))]
    for (const game of early) {
      expect(viewGame(game, organiser, catalogue).players.every((p) => p.seat === null)).toBe(true)
      expect(viewScreen(game).players.every((p) => p.seat === null)).toBe(true)
    }
    const done = assignAll(keepAll(begun(6, settings)))
    expect(viewGame(done, organiser, catalogue).players.map((p) => p.seat).sort()).toEqual([1, 2, 3, 4, 5, 6])
    expect(viewScreen(done).players.every((p) => p.seat !== null)).toBe(true)
  })

  it('starts play with the revealed speaker only', () => {
    const game = readyToStart()
    const stamp = { requestId: 'r1', at: '2026-01-01T00:00:00.000Z' }
    const other = game.players.find((p) => p.id !== game.speakerPlayerId)!.id
    expect(failure(() => startPlay(game, organiser, { speakerPlayerId: other, victoryPoints: 10 }, stamp)).code).toBe('conflict')
    expect(startPlay(game, organiser, { speakerPlayerId: game.speakerPlayerId, victoryPoints: 10 }, stamp).records).toHaveLength(1)
    expect(startPlay(game, organiser, { speakerPlayerId: null, victoryPoints: 10 }, stamp).records).toHaveLength(1)
  })

  it('keeps no speaker on a restart, or when a game with a chosen speaker becomes a Twilight’s Fall game', () => {
    const organiserSpeaks = { speakerMode: 'organiser' as const }
    const standard = twilight(6, { mode: 'standard', twilight: null, method: 'assigned', ...organiserSpeaks })
    const picked = setSpeaker(standard, standard.players[0]!.id)
    expect(picked.speakerPlayerId).not.toBeNull()
    const switched = updateSettings(picked, { ...picked, mode: 'twilight', twilight: { dealing: 'random', packCount: null } }, catalogue, seeded())
    expect(switched.speakerPlayerId).toBeNull()
    const restarted = restartDraft({ ...assignAll(keepAll(begun(6, organiserSpeaks))), speakerMode: 'organiser' })
    expect(restarted.speakerPlayerId).toBeNull()
  })
})

it('adds a player to a Twilight’s Fall game whatever the set size says', () => {
  const game = twilight(4, { method: 'dealt_sets', setSize: 20, setsVisible: true })
  expect(addPlayer(game, 'Fifth', catalogue, seeded()).players).toHaveLength(5)
})
