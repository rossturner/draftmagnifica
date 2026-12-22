import { describe, expect, it } from 'vitest'
import type { GameView } from '../../worker/draft/view.ts'
import { usualRules } from '../../worker/milty/rules.ts'
import { cardById, kings, SPLICE_LIMITS } from '../../worker/twilight/cards.ts'
import { setUp } from './game-setup.ts'

export const twilightGame = { expansionIds: ['pok', 'te'], method: 'dealt_sets', setSize: 2, setsVisible: true, seatMode: 'random', speakerMode: 'random', mode: 'twilight', twilight: { dealing: 'even', packCount: null }, playerNames: ['Hannah', 'Marcus', 'Priya'] }

export async function toAssign(changes: object = {}) {
  const game = await setUp({ ...twilightGame, ...changes })
  await game.organiser.ok('POST', `${game.path}/start`)
  for (let waiting = true; waiting; ) {
    waiting = false
    for (const player of game.players) {
      const { twilight } = await player.browser.ok<GameView>('GET', game.path)
      if (twilight!.phase !== 'cards' || !twilight!.me!.hand) continue
      await player.browser.ok('POST', `${game.path}/twilight/keeps`, { card: twilight!.me!.hand[0], held: twilight!.me!.kept.length })
      waiting = true
    }
  }
  return game
}

export async function toReveal(changes: object = {}) {
  const game = await toAssign(changes)
  for (const player of game.players) {
    const [priority, home, units] = (await player.browser.ok<GameView>('GET', game.path)).twilight!.me!.kept.map((k) => k.card)
    await player.browser.ok('PUT', `${game.path}/twilight/assignment`, { priority, home, units, kingIds: kings.map((k) => k.id) })
  }
  return game
}

type Playing = Awaited<ReturnType<typeof setUp>>

async function finishSplice(game: Playing) {
  for (let waiting = true; waiting; ) {
    waiting = false
    for (const player of game.players) {
      const { twilight } = await player.browser.ok<GameView>('GET', game.path)
      const splice = twilight!.me!.splice!
      if (twilight!.phase !== 'splice' || !splice.hand) continue
      const typeOf = (id: string) => cardById.get(id)!.type as keyof typeof SPLICE_LIMITS
      const card = splice.hand.find((c) => splice.kept.filter((k) => typeOf(k.card) === typeOf(c)).length < SPLICE_LIMITS[typeOf(c)])!
      await player.browser.ok('POST', `${game.path}/twilight/splice/keeps`, { card, held: splice.kept.length })
      waiting = true
    }
  }
}

async function chooseStarting(game: Playing, player: Playing['players'][number]) {
  const kept = (await player.browser.ok<GameView>('GET', game.path)).twilight!.me!.splice!.kept.map((k) => k.card)
  const ofType = (type: string) => kept.filter((c) => cardById.get(c)!.type === type)
  const cards = [...ofType('ability').slice(0, 2), ofType('upgrade')[0]!, ofType('genome')[0]!]
  await player.browser.ok('PUT', `${game.path}/twilight/starting`, { cards })
  return cards
}

async function toPlay() {
  const game = await toReveal({ systemMode: 'table' })
  await finishSplice(game)
  for (const player of game.players) await chooseStarting(game, player)
  const { speakerPlayerId } = await game.organiser.ok<GameView>('GET', game.path)
  const view = await game.organiser.ok<GameView>('POST', `${game.path}/play/start`, { requestId: 'start', speakerPlayerId, victoryPoints: 10 })
  return { game, view }
}

describe('a Twilight’s Fall game', () => {
  it('tells the list of games whether the cards are being chosen or assigned', async () => {
    type Listed = { id: string; mode: string; twilightPhase: string | null; doneCount: number }
    const listed = async (game: Awaited<ReturnType<typeof setUp>>) => (await game.organiser.ok<{ games: Listed[] }>('GET', '/games')).games.find((g) => game.path.endsWith(g.id))!
    const started = await setUp(twilightGame)
    await started.organiser.ok('POST', `${started.path}/start`)
    expect(await listed(started)).toMatchObject({ mode: 'twilight', twilightPhase: 'cards' })
    const assigning = await toAssign()
    expect(await listed(assigning)).toMatchObject({ twilightPhase: 'assign', doneCount: 0 })
  })

  it('stores every step and gives it back, from the first hand to the reveal', async () => {
    const game = await toReveal()
    const seen = await game.organiser.ok<GameView>('GET', game.path)
    expect(seen.stage).toBe('ready')
    expect(new Set(seen.players.map((p) => p.result!.kingId)).size).toBe(3)
    expect(seen.players.every((p) => p.result!.homeId && p.result!.colourId)).toBe(true)
    expect(Object.keys(seen.twilight!.revealed!)).toHaveLength(3)
    expect(seen.players.find((p) => p.seat === 1)!.id).toBe(seen.speakerPlayerId)
  })

  it('stores a Milty game’s packs and picks and gives them back, from the first pick to the reveal', async () => {
    const names = ['Hannah', 'Marcus', 'Priya', 'Rachel', 'Thomas', 'Georgia']
    const milty = { sliceCount: 7, poolSize: 9, bans: false, source: 'random', orderMode: 'random', rules: usualRules }
    const game = await setUp({ ...twilightGame, method: 'ban_rank', setSize: null, setsVisible: null, setup: 'milty', milty, twilight: { dealing: 'even', packCount: 7 }, playerNames: names })
    let view = await game.organiser.ok<GameView>('POST', `${game.path}/start`)
    expect(view.twilight!.packs).toHaveLength(7)
    const listed = async () => (await game.organiser.ok<{ games: { id: string; twilightPhase: string | null; doneCount: number }[] }>('GET', '/games')).games.find((g) => game.path.endsWith(g.id))!
    expect(await listed()).toMatchObject({ twilightPhase: 'picks', doneCount: 0 })
    for (let turn = view.milty!.turn; turn; turn = view.milty!.turn) {
      const round = Math.floor(turn.position / names.length)
      const pick = round === 0 ? { kind: 'slice', slice: turn.position } : round === 1 ? { kind: 'pack', pack: turn.position - names.length } : { kind: 'king', kingId: kings[turn.position - 2 * names.length]!.id }
      view = await game.players.find((p) => p.id === turn.playerId)!.browser.ok<GameView>('POST', `${game.path}/milty/picks`, { position: turn.position, pick })
    }
    const back = await game.organiser.ok<GameView>('GET', game.path)
    expect(back.milty!.picks).toEqual(view.milty!.picks)
    expect(back.milty!.picks.filter((p) => p.kind === 'king')).toHaveLength(names.length)
    expect(back.twilight!.phase).toBe('assign')
    expect(await listed()).toMatchObject({ twilightPhase: 'assign', doneCount: 0 })
    for (const player of game.players) {
      const [priority, home, units] = (await player.browser.ok<GameView>('GET', game.path)).twilight!.me!.kept.map((k) => k.card)
      await player.browser.ok('PUT', `${game.path}/twilight/assignment`, { priority, home, units, kingIds: [] })
    }
    const seen = await game.organiser.ok<GameView>('GET', game.path)
    expect(seen.stage).toBe('ready')
    expect(new Set(seen.players.map((p) => p.seat)).size).toBe(names.length)
    const kingPicks = back.milty!.picks.filter((p) => p.kind === 'king')
    expect(seen.players.map((p) => p.result!.kingId).sort()).toEqual(kingPicks.map((p) => (p.kind === 'king' ? p.kingId : '')).sort())
  })

  it('stores the objectives, hands, keeps and starting cards, and a restart of the splice replaces the hands and clears the rest', async () => {
    const game = await toReveal({ systemMode: 'table' })
    const view = (player: { browser: { ok: <T>(method: string, path: string) => Promise<T> } }) => player.browser.ok<GameView>('GET', game.path)
    const listed = async () => (await game.organiser.ok<{ games: { id: string; twilightPhase: string | null; doneCount: number }[] }>('GET', '/games')).games.find((g) => game.path.endsWith(g.id))!
    const first = await view(game.players[0]!)
    expect(await listed()).toMatchObject({ twilightPhase: 'splice', doneCount: 0 })
    const objectives = first.twilight!.objectives
    expect(first.twilight!.phase).toBe('splice')
    expect(objectives).toHaveLength(2)
    const dealt = first.twilight!.me!.splice!.hand
    const restarted = await game.organiser.ok<GameView>('POST', `${game.path}/twilight/splice/restart`)
    expect(restarted.twilight!.objectives).toEqual(objectives)
    expect((await view(game.players[0]!)).twilight!.me!.splice!.hand).not.toEqual(dealt)

    await finishSplice(game)
    const sent: Record<string, string[]> = {}
    for (const player of game.players) {
      expect((await view(player)).twilight!.phase).toBe('starting')
      expect(await listed()).toMatchObject({ twilightPhase: 'starting', doneCount: Object.keys(sent).length })
      sent[player.id] = await chooseStarting(game, player)
    }
    const seen = await view(game.players[1]!)
    expect(seen.twilight!.phase).toBe('done')
    expect(await listed()).toMatchObject({ twilightPhase: null })
    expect(seen.twilight!.starting).toEqual(sent)
    expect(seen.twilight!.objectives).toEqual(objectives)

    const again = await game.organiser.ok<GameView>('POST', `${game.path}/twilight/splice/restart`)
    expect(again.twilight!.phase).toBe('splice')
    expect(again.twilight!.starting).toBeNull()
    for (const player of game.players) expect((await view(player)).twilight!.me).toMatchObject({ starting: null, splice: { kept: [] } })
  })

  it('stores a tyrant and an edict that names a player, and gives them back', async () => {
    const { game } = await toPlay()
    const [tyrant, censured] = [game.players[1]!.id, game.players[2]!.id]
    const record = (action: object) => game.organiser.ok<GameView>('POST', `${game.path}/play/records`, { requestId: crypto.randomUUID(), action })
    await record({ kind: 'tyrant', playerId: tyrant })
    await record({ kind: 'edict', edict: 'censure', playerId: censured, extra: true })
    const back = await game.players[0]!.browser.ok<GameView>('GET', game.path)
    expect(back.play).toMatchObject({ tyrant, edicts: [{ id: 'censure', playerId: censured, active: true }] })
  })

  it('replaces the tyrant’s edict through the route and keeps an extra edict apart', async () => {
    const { game, view: started } = await toPlay()
    let view = started
    const record = async (action: object) => (view = await game.organiser.ok<GameView>('POST', `${game.path}/play/records`, { requestId: crypto.randomUUID(), action }))
    await record({ kind: 'tyrant', playerId: game.players[1]!.id })
    while (view.play!.chooser) await record({ kind: 'choose', card: view.play!.cards.find((c) => !c.holder)!.id, chooser: view.play!.chooser })
    for (let i = 0; i < 3; i++) await record({ kind: 'next', counter: view.play!.counter })
    expect(view.play!.phase).toBe('benediction')
    await record({ kind: 'edict', edict: 'bless' })
    await record({ kind: 'edict', edict: 'foretell', extra: true })
    await record({ kind: 'edict', edict: 'arise', replaces: view.play!.edicts.find((e) => e.id === 'bless')!.position })
    expect(view.play!.edicts.map((e) => [e.id, e.extra])).toEqual([['foretell', true], ['arise', false]])
  })

  it('stores a card that moves from one player to another, and puts it back on undo', async () => {
    const { game } = await toPlay()
    const [a, b] = [game.players[0]!.id, game.players[1]!.id]
    const record = (action: object) => game.organiser.ok<GameView>('POST', `${game.path}/play/records`, { requestId: crypto.randomUUID(), action })
    await record({ kind: 'gainCard', card: 'awakening', playerId: a })
    const holders = (view: GameView) => Object.entries(view.play!.held).filter(([, cards]) => cards.includes('awakening')).map(([id]) => id)
    const moved = await record({ kind: 'gainCard', card: 'awakening', playerId: b })
    expect(holders(moved)).toEqual([b])
    expect(moved.play!.history.at(-1)!.players).toEqual([{ playerId: b, role: 'player', points: 0 }, { playerId: a, role: 'other', points: 0 }])
    const undone = await game.organiser.ok<GameView>('DELETE', `${game.path}/play/records/last`, { counter: moved.play!.counter })
    expect(holders(undone)).toEqual([a])
  })
})
