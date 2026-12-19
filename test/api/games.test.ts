import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import type { listGames } from '../../worker/db/games.ts'
import type { GameView } from '../../worker/draft/view.ts'
import { env } from '../support.ts'
import { Browser, signedIn } from './browser.ts'
import { newGame, setUp } from './game-setup.ts'

const lists = [
  ['arborec', 'winnu', 'xxcha-kingdom'],
  ['nomad', 'winnu', 'xxcha-kingdom'],
  ['empyrean', 'winnu', 'xxcha-kingdom'],
]
const settingsOf = ({ title: _t, plannedDate: _d, playerNames: _p, ...rest }: typeof newGame) => rest
const rank = (i: number) => ({ factionIds: lists[i], colourIds: [] })

async function atRanking(changes: object = {}) {
  const game = await setUp(changes)
  await game.organiser.ok<GameView>('POST', `${game.path}/start`)
  for (const p of game.players) await p.browser.ok<GameView>('PUT', `${p.path}/ban`, { factionId: null })
  return game
}

describe('a whole game', () => {
  it('runs from creation to ready', async () => {
    const { organiser, path, players } = await atRanking()
    for (const [i, p] of players.entries()) await p.browser.ok<GameView>('PUT', `${p.path}/ranking`, rank(i))
    const view = await organiser.ok<GameView>('GET', path)
    expect(view.stage).toBe('ready')
    expect(view.players.map((p) => p.result!.factionId)).toEqual(['arborec', 'nomad', 'empyrean'])
    expect(view.speakerPlayerId).not.toBeNull()
    const { games } = await organiser.ok<{ games: object[] }>('GET', '/games')
    expect(games).toMatchObject([{ title: 'Friday game', plannedDate: '2027-01', stage: 'ready' }])
  })

  it('settles the game once when the last two players submit together', async () => {
    for (let round = 0; round < 5; round++) {
      const { organiser, path, players } = await atRanking()
      await players[0]!.browser.ok<GameView>('PUT', `${players[0]!.path}/ranking`, rank(0))
      const replies = await Promise.all(
        [1, 2].map((i) => players[i]!.browser.ok<GameView>('PUT', `${players[i]!.path}/ranking`, rank(i))),
      )
      const view = await organiser.ok<GameView>('GET', path)
      expect(view.stage).toBe('ready')
      expect(replies.filter((r) => r.stage === 'ready')).toHaveLength(1)
      expect(replies.find((r) => r.stage === 'ready')!.players).toEqual(view.players)
    }
  })

  it("never lets the organiser overwrite a player's own choice made at the same moment", async () => {
    const { organiser, path, players } = await setUp()
    await organiser.ok<GameView>('POST', `${path}/start`)
    const [a] = players
    const [own] = await Promise.all([
      a!.browser.send('PUT', `${a!.path}/ban`, { factionId: 'arborec' }),
      organiser.send('PUT', `${a!.path}/ban`, { factionId: 'winnu' }),
    ])
    expect(own.status).toBe(200)
    expect((await a!.browser.ok<GameView>('GET', path)).me!.ban).toEqual({ factionId: 'arborec' })
  })

  it('starts a draft only once when the button is pressed twice', async () => {
    const { organiser, path } = await setUp({ method: 'dealt_sets', setSize: 3, setsVisible: true, speakerMode: 'random' })
    const replies = await Promise.all([1, 2].map(() => organiser.send('POST', `${path}/start`)))
    expect(replies.map((r) => r.status).sort()).toEqual([200, 409])
    const started = await replies.find((r) => r.ok)!.json<GameView>()
    const now = await organiser.ok<GameView>('GET', path)
    expect(now.players.map((p) => p.set!.toSorted())).toEqual(started.players.map((p) => p.set!.toSorted()))
    expect(now.speakerPlayerId).toBe(started.speakerPlayerId)
  })

  it('lets a browser play in two games', async () => {
    const [one, two] = [await setUp(), await setUp()]
    const { browser, id } = one.players[0]!
    await browser.ok('POST', `${two.path}/enter`, { key: two.players[1]!.key })
    expect((await browser.ok<GameView>('GET', one.path)).me!.playerId).toBe(id)
    expect((await browser.ok<GameView>('GET', two.path)).me!.playerId).toBe(two.players[1]!.id)
  })

  it('lets a stand-in carry on with the choices already made', async () => {
    const { organiser, path, players } = await atRanking()
    const [a] = players
    await a!.browser.ok('PUT', `${a!.path}/ranking`, rank(0))
    await organiser.ok('POST', `${a!.path}/replace`, { name: 'Dee' })
    const { links } = await organiser.ok<{ links: { playerId: string; url: string }[] }>('GET', `${path}/links`)
    const key = new URL(links.find((l) => l.playerId === a!.id)!.url).searchParams.get('key')
    const standIn = new Browser()
    expect(await standIn.ok('POST', `${path}/enter`, { key })).toEqual({ playerName: 'Dee', switched: false })
    expect((await standIn.ok<GameView>('GET', path)).me!.ranking).toEqual(rank(0).factionIds)
  })

  it('answers 409 to a choice for a stage that has closed', async () => {
    const { players } = await atRanking()
    const late = await players[0]!.browser.send('PUT', `${players[0]!.path}/ban`, { factionId: 'arborec' })
    expect(late.status).toBe(409)
    expect(await late.json()).toEqual({ error: 'The game has moved on to another stage.' })
  })
})

describe('access', () => {
  it('shows a game only to its players and organiser', async () => {
    const { path, id } = await setUp()
    const other = await setUp()
    for (const browser of [new Browser(), await signedIn(), other.players[0]!.browser]) {
      expect((await browser.send('GET', path)).status).toBe(403)
    }
    const wrongGame = await new Browser().send('POST', `/games/${id}/enter`, { key: other.players[0]!.key })
    expect(wrongGame.status).toBe(403)
    expect((await new Browser().send('GET', '/games/nope')).status).toBe(404)
  })

  it('keeps management to the organiser of that game', async () => {
    const { path, players } = await setUp()
    const calls = [
      ['POST', `${path}/start`, undefined],
      ['POST', `${path}/restart`, undefined],
      ['DELETE', path, undefined],
      ['GET', `${path}/links`, undefined],
      ['POST', `${path}/players`, { name: 'Dee' }],
      ['DELETE', players[1]!.path, undefined],
      ['POST', `${players[1]!.path}/reset-link`, undefined],
      ['POST', `${players[1]!.path}/replace`, { name: 'Dee' }],
      ['PUT', `${players[1]!.path}/name`, { name: 'Dee' }],
      ['PUT', `${path}/details`, { title: 'Mine', plannedDate: null }],
      ['PUT', `${path}/settings`, { ...settingsOf(newGame), seatMode: 'random' }],
      ['PUT', `${path}/seats`, { playerIds: players.map((p) => p.id) }],
      ['PUT', `${path}/speaker`, { playerId: players[0]!.id }],
    ] as const
    for (const browser of [players[0]!.browser, await signedIn()]) {
      for (const [method, url, body] of calls) {
        expect((await browser.send(method, url, body)).status, `${method} ${url}`).toBe(403)
      }
    }
  })

  it('stops an old link as soon as it is reset or its player is replaced', async () => {
    const { organiser, path, players } = await setUp()
    await organiser.ok<GameView>('POST', `${players[0]!.path}/reset-link`)
    await organiser.ok<GameView>('POST', `${players[1]!.path}/replace`, { name: 'Dee' })
    for (const p of players.slice(0, 2)) {
      expect((await p.browser.send('GET', path)).status).toBe(403)
      expect((await p.browser.send('POST', `${path}/enter`, { key: p.key })).status).toBe(403)
    }
    expect((await players[2]!.browser.send('GET', path)).status).toBe(200)
  })

  it("makes the organiser that player as well when they open a player's link", async () => {
    const { organiser, path, players } = await setUp()
    expect((await organiser.ok<GameView>('GET', path)).me).toBeNull()
    const reply = await organiser.ok('POST', `${path}/enter`, { key: players[1]!.key })
    expect(reply).toEqual({ playerName: 'Ben', switched: false })
    const view = await organiser.ok<GameView>('GET', path)
    expect(view.isOrganiser).toBe(true)
    expect(view.me!.playerId).toBe(players[1]!.id)
  })

  it('keeps the organiser in charge when the link they opened is reset', async () => {
    const { organiser, path, players } = await setUp()
    await organiser.ok('POST', `${path}/enter`, { key: players[1]!.key })
    await organiser.ok('POST', `${players[1]!.path}/reset-link`)
    const response = await organiser.send('GET', path)
    expect(response.status).toBe(200)
    const view = await response.json<GameView>()
    expect(view.isOrganiser).toBe(true)
    expect(view.me).toBeNull()
  })

  it('hides choices from everyone else until they are revealed', async () => {
    const { organiser, path, players } = await setUp()
    await organiser.ok<GameView>('POST', `${path}/start`)
    const [a, b] = players
    await a!.browser.ok<GameView>('PUT', `${a!.path}/ban`, { factionId: 'arborec' })
    for (const browser of [organiser, b!.browser]) {
      const view: GameView = await browser.ok<GameView>('GET', path)
      expect(view.players[0]).toMatchObject({ submitted: true, ban: null })
      expect(JSON.stringify({ ...view, factionIds: [] })).not.toContain('arborec')
    }
  })
})

describe('saving the whole form', () => {
  const formOf = (view: GameView) => ({
    title: view.title,
    plannedDate: view.plannedDate,
    note: view.note,
    ...settingsOf(newGame),
    players: view.players.map((p) => ({ id: p.id as string | null, name: p.name })),
  })

  it("changes the game in one request and leaves the remaining players' links working", async () => {
    const { organiser, id, path, players } = await setUp()
    const [a, b, c] = players
    const form = formOf(await organiser.ok<GameView>('GET', path))
    const changed = {
      ...form,
      title: 'Saturday game',
      note: 'Doors at 10.',
      players: [form.players[0]!, { id: c!.id, name: 'Cyrus' }, { id: null, name: 'Dorothy' }],
    }
    const view = await organiser.ok<GameView>('PUT', path, changed)
    expect(view).toMatchObject({ title: 'Saturday game', note: 'Doors at 10.', stage: 'setting_up' })
    expect(view.players.map((p) => p.name)).toEqual(['Ana', 'Cyrus', 'Dorothy'])
    expect((await a!.browser.send('GET', path)).status).toBe(200)
    expect((await c!.browser.ok<GameView>('GET', path)).me!.playerId).toBe(c!.id)
    expect((await b!.browser.send('GET', path)).status).toBe(403)
    const { links } = await organiser.ok<{ links: { playerId: string }[] }>('GET', `/games/${id}/links`)
    expect(links).toHaveLength(3)
    expect((await organiser.ok<GameView>('GET', path)).players.map((p) => p.name)).toEqual(['Ana', 'Cyrus', 'Dorothy'])
  })

  it('changes nothing when any part of the form is refused', async () => {
    const { organiser, path } = await setUp()
    const form = formOf(await organiser.ok<GameView>('GET', path))
    const refused = await organiser.send('PUT', path, { ...form, title: 'Changed', players: form.players.slice(0, 2) })
    expect(refused.status).toBe(400)
    const view = await organiser.ok<GameView>('GET', path)
    expect(view.title).toBe('Friday game')
    expect(view.players).toHaveLength(3)
  })

  it('names the players field when a name in the list is wrong', async () => {
    const { organiser, path } = await setUp()
    const form = formOf(await organiser.ok<GameView>('GET', path))
    const players = [form.players[0]!, { id: form.players[1]!.id, name: ' ' }, form.players[2]!]
    const refused = await organiser.send('PUT', path, { ...form, players })
    expect(refused.status).toBe(400)
    expect(await refused.json()).toEqual({ error: 'Enter a name.', field: 'players' })
  })

  it('is for the organiser, before the draft starts', async () => {
    const { organiser, path, players } = await setUp()
    const form = formOf(await organiser.ok<GameView>('GET', path))
    expect((await players[0]!.browser.send('PUT', path, form)).status).toBe(403)
    await organiser.ok('POST', `${path}/start`)
    expect((await organiser.send('PUT', path, form)).status).toBe(409)
  })
})

describe('the list of games', () => {
  type Listed = { id: string; stage: string; playerCount: number; doneCount: number }
  const listed = async (organiser: Browser, id: string) => {
    const { games } = await organiser.ok<{ games: Listed[] }>('GET', '/games')
    const { stage, playerCount, doneCount } = games.find((g) => g.id === id)!
    return { stage, playerCount, doneCount }
  }

  it('counts the players who have finished each step of ban and rank', async () => {
    const { organiser, id, path, players } = await setUp()
    expect(await listed(organiser, id)).toEqual({ stage: 'setting_up', playerCount: 3, doneCount: 3 })
    await organiser.ok('POST', `${path}/start`)
    expect(await listed(organiser, id)).toEqual({ stage: 'banning', playerCount: 3, doneCount: 0 })
    await players[0]!.browser.ok('PUT', `${players[0]!.path}/ban`, { factionId: null })
    expect(await listed(organiser, id)).toEqual({ stage: 'banning', playerCount: 3, doneCount: 1 })
    for (const p of players.slice(1)) await p.browser.ok('PUT', `${p.path}/ban`, { factionId: 'winnu' })
    expect(await listed(organiser, id)).toEqual({ stage: 'ranking', playerCount: 3, doneCount: 0 })
    const list = { factionIds: ['arborec', 'nomad', 'empyrean'], colourIds: [] }
    for (const p of players.slice(0, 2)) await p.browser.ok('PUT', `${p.path}/ranking`, list)
    expect(await listed(organiser, id)).toEqual({ stage: 'ranking', playerCount: 3, doneCount: 2 })
    await players[2]!.browser.ok('PUT', `${players[2]!.path}/ranking`, list)
    expect(await listed(organiser, id)).toEqual({ stage: 'ready', playerCount: 3, doneCount: 3 })
  })

  it('counts the players who hold a faction while one chooses from what is left', async () => {
    const { organiser, id, path, players } = await setUp({ playerNames: ['Hannah', 'Marcus', 'Priya', 'Rachel', 'Thomas'] })
    await organiser.ok('POST', `${path}/start`)
    for (const p of players) await p.browser.ok('PUT', `${p.path}/ban`, { factionId: null })
    const list = { factionIds: ['arborec', 'nomad', 'empyrean', 'winnu'], colourIds: [] }
    for (const p of players) await p.browser.ok('PUT', `${p.path}/ranking`, list)
    expect(await listed(organiser, id)).toEqual({ stage: 'leftover', playerCount: 5, doneCount: 4 })
  })

  it('counts the players who have chosen from what they were offered', async () => {
    const hand = { method: 'dealt_sets', setSize: 3, setsVisible: true, speakerMode: 'random' }
    const { organiser, id, path, players } = await setUp(hand)
    const started = await organiser.ok<GameView>('POST', `${path}/start`)
    expect(await listed(organiser, id)).toEqual({ stage: 'picking', playerCount: 3, doneCount: 0 })
    const first = started.players.find((p) => p.id === players[0]!.id)!
    await players[0]!.browser.ok('PUT', `${players[0]!.path}/pick`, { factionId: first.set![0], colourIds: [] })
    expect(await listed(organiser, id)).toEqual({ stage: 'picking', playerCount: 3, doneCount: 1 })
  })

  it('types both counts as plain numbers', () => {
    type Row = Awaited<ReturnType<typeof listGames>>[number]
    expectTypeOf<Row['playerCount']>().toEqualTypeOf<number>()
    expectTypeOf<Row['doneCount']>().toEqualTypeOf<number>()
  })

  it('does not count bans kept from removed players while banning', async () => {
    const { organiser, id, path, players } = await setUp()
    await organiser.ok('POST', `${path}/start`)
    await players[0]!.browser.ok('PUT', `${players[0]!.path}/ban`, { factionId: 'winnu' })
    await env.DB.prepare('INSERT INTO ban (id, game_id, player_id, faction_id, by_organiser) VALUES (?, ?, NULL, ?, 0)')
      .bind('kept-ban', id, 'arborec')
      .run()
    expect(await listed(organiser, id)).toEqual({ stage: 'banning', playerCount: 3, doneCount: 1 })
  })

  it('reads every game in one query', async () => {
    const { organiser } = await setUp()
    await organiser.ok('POST', '/games', { ...newGame, title: 'Second game' })
    const prepare = vi.spyOn(env.DB, 'prepare')
    try {
      const { games } = await organiser.ok<{ games: { title: string }[] }>('GET', '/games')
      expect(games.map((g) => g.title).sort()).toEqual(['Friday game', 'Second game'])
      expect(prepare.mock.calls).toHaveLength(2)
    } finally {
      prepare.mockRestore()
    }
  })
})

describe('the note for players', () => {
  it('is kept with a new game and can be changed at any stage', async () => {
    const { organiser, path, players } = await setUp({ note: '  Doors at 10.  ' })
    expect((await players[0]!.browser.ok<GameView>('GET', path)).note).toBe('Doors at 10.')
    const early = { title: 'Friday game', plannedDate: null, note: 'Doors at 11.' }
    expect((await organiser.ok<GameView>('PUT', `${path}/details`, early)).note).toBe('Doors at 11.')
    await organiser.ok<GameView>('POST', `${path}/start`)
    const changed = { title: 'Friday game', plannedDate: null, note: 'Moved to Saturday.' }
    expect((await organiser.ok<GameView>('PUT', `${path}/details`, changed)).note).toBe('Moved to Saturday.')
    expect((await players[0]!.browser.ok<GameView>('GET', path)).note).toBe('Moved to Saturday.')
  })

  it('keeps line breaks and drops space around the note', async () => {
    const { organiser, path } = await setUp({ note: '\n  Doors at 10.\nBring snacks.  \n' })
    expect((await organiser.ok<GameView>('GET', path)).note).toBe('Doors at 10.\nBring snacks.')
  })

  it('is empty when a game is created without one', async () => {
    const { organiser, path } = await setUp()
    expect((await organiser.ok<GameView>('GET', path)).note).toBe('')
  })

  it('is required when the details are changed, so leaving it out keeps the old one', async () => {
    const { organiser, path } = await setUp({ note: 'Doors at 10.' })
    const refused = await organiser.send('PUT', `${path}/details`, { title: 'T', plannedDate: null })
    expect(refused.status).toBe(400)
    expect((await organiser.ok<GameView>('GET', path)).note).toBe('Doors at 10.')
  })

  it('is accepted at 1,000 characters even when padded with spaces', async () => {
    const { organiser, path } = await setUp()
    const note = `  ${'x'.repeat(1000)}  `
    const saved = await organiser.ok<GameView>('PUT', `${path}/details`, { title: 'T', plannedDate: null, note })
    expect(saved.note).toHaveLength(1000)
  })

  it('is refused over 1,000 characters', async () => {
    const { organiser, path } = await setUp()
    const refused = await organiser.send('PUT', `${path}/details`, { title: 'T', plannedDate: null, note: 'x'.repeat(1001) })
    expect(refused.status).toBe(400)
    expect(await refused.json()).toMatchObject({ error: 'A note can be at most 1,000 characters.' })
  })
})

describe('Uncharted Space', () => {
  it('is saved with the game and comes back in its view', async () => {
    const { organiser, path } = await setUp({ expansionIds: ['us'] })
    expect((await organiser.ok<GameView>('GET', path)).expansionIds).toEqual(['us'])
  })
})

describe('input', () => {
  it.each([
    [{ plannedDate: '2027-02-30' }, { error: 'Enter a date or a month.', field: 'plannedDate' }],
    [{ plannedDate: '2027-13' }, { error: 'Enter a date or a month.', field: 'plannedDate' }],
    [{ playerNames: ['Ana', 'Ben'] }, { error: 'A game needs at least 3 players.' }],
    [{ expansionIds: ['ds'] }, { error: 'Discordant Stars needs Prophecy of Kings.' }],
    [
      { expansionIds: [], playerNames: ['Hannah', 'Marcus', 'Priya', 'Rachel', 'Thomas', 'Georgia', 'Walter'] },
      { error: 'These expansions allow up to 6 players. Add Prophecy of Kings for 7 or 8.' },
    ],
  ])('explains what is wrong with %j', async (changes, body) => {
    const response = await (await signedIn()).send('POST', '/games', { ...newGame, ...changes })
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual(body)
  })

  it.each([
    [{ title: '  ' }, 'title', 'Enter a title.'],
    [{ title: 'x'.repeat(101) }, 'title', 'A title can be at most 100 characters.'],
    [{ plannedDate: 'soon' }, 'plannedDate', 'Enter a date or a month.'],
    [{ note: 'x'.repeat(1001) }, 'note', 'A note can be at most 1,000 characters.'],
    [{ playerNames: ['Ana', ' ', 'Cyrus'] }, 'playerNames', 'Enter a name.'],
    [{ playerNames: ['Ana', 'x'.repeat(41), 'Cyrus'] }, 'playerNames', 'A name can be at most 40 characters.'],
    [{ playerNames: Array.from({ length: 10 }, (_, i) => `P${i}`) }, 'playerNames', 'A game can have at most 9 players.'],
    [{ expansionIds: ['pok', 'pok'] }, 'expansionIds', 'Choose each expansion once.'],
    [{ method: 'draft' }, 'method', 'The page sent something the site cannot accept. Reload the page and try again.'],
  ])('names the field that %j gets wrong', async (changes, field, error) => {
    const response = await (await signedIn()).send('POST', '/games', { ...newGame, ...changes })
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error, field })
  })

  it("names no field when the game's rules refuse a change", async () => {
    const response = await (await signedIn()).send('POST', '/games', { ...newGame, playerNames: ['Ana', 'Ben'] })
    expect(await response.json()).toEqual({ error: 'A game needs at least 3 players.' })
  })

  it('uses no contractions in what it tells people', async () => {
    const { organiser, id, path, players } = await setUp()
    const said = [
      await (await new Browser().send('GET', path)).json<{ error: string }>(),
      await (await new Browser().send('GET', '/games/none')).json<{ error: string }>(),
      await (await new Browser().send('POST', `/games/${id}/enter`, { key: 'wrong' })).json<{ error: string }>(),
      await (await organiser.send('PUT', `${path}/speaker`, { playerId: players[0]!.id })).json<{ error: string }>(),
    ].map((body) => body.error)
    expect(said).toEqual([
      'Open your personal link to see this game.',
      'This game does not exist.',
      'This link no longer works. Ask the organiser for a new one.',
      'The organiser does not choose the speaker in this game.',
    ])
  })

  it('explains an unknown address', async () => {
    const response = await (await signedIn()).send('GET', '/nowhere')
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({
      error: 'The page asked for something the site does not have. Reload the page and try again.',
    })
  })

  it('answers broken JSON with 400', async () => {
    const response = await (await signedIn()).send('POST', '/games', undefined, { 'Content-Type': 'application/json' })
    expect(response.status).toBe(400)
  })

  it('checks who is asking before what they sent', async () => {
    const { path, players } = await setUp()
    const stranger = new Browser()
    const broken = { 'Content-Type': 'application/json' }
    expect((await stranger.send('POST', '/games', { title: 3 })).status).toBe(403)
    expect((await stranger.send('POST', '/games', undefined, broken)).status).toBe(403)
    expect((await stranger.send('PUT', `${path}/details`, { title: 3 })).status).toBe(403)
    expect((await stranger.send('PUT', `${path}/details`, undefined, broken)).status).toBe(403)
    expect((await stranger.send('PUT', `${players[0]!.path}/ban`, { factionId: 3 })).status).toBe(403)
    expect((await players[0]!.browser.send('PUT', `${path}/settings`, { method: 3 })).status).toBe(403)
  })

  it('needs a signed-in organiser to create a game, and deletes everything with it', async () => {
    expect((await new Browser().send('POST', '/games', newGame)).status).toBe(403)
    const { organiser, path, players } = await atRanking()
    await organiser.ok('DELETE', path)
    expect((await players[0]!.browser.send('GET', path)).status).toBe(404)
  })
})

describe('player cookies', () => {
  it('forgets a link that no longer works', async () => {
    const { organiser, id, path, players } = await setUp()
    const [a] = players
    await organiser.ok<GameView>('POST', `${a!.path}/reset-link`)
    expect((await a!.browser.send('GET', path)).status).toBe(403)
    expect(a!.browser.cookies.has(`player_${id}`)).toBe(false)
  })

  it('forgets a game that has been deleted', async () => {
    const { organiser, id, path, players } = await setUp()
    await organiser.ok('DELETE', path)
    const [a] = players
    expect((await a!.browser.send('GET', path)).status).toBe(404)
    expect(a!.browser.cookies.has(`player_${id}`)).toBe(false)
  })
})

describe("opening another player's link", () => {
  type Entered = { playerName: string; switched: boolean }

  it('says when the browser has switched from one player to another', async () => {
    const { id, path, players } = await setUp()
    const [a, b] = players
    const browser = new Browser()
    const enter = (key: string) => browser.ok<Entered>('POST', `/games/${id}/enter`, { key })
    expect(await enter(a!.key)).toEqual({ playerName: 'Ana', switched: false })
    expect(await enter(a!.key)).toEqual({ playerName: 'Ana', switched: false })
    expect(await enter(b!.key)).toEqual({ playerName: 'Ben', switched: true })
    expect((await browser.ok<GameView>('GET', path)).me!.playerId).toBe(b!.id)
  })

  it('does not count a link that had stopped working as a switch', async () => {
    const { organiser, id, players } = await setUp()
    const [a, b] = players
    await organiser.ok('POST', `${a!.path}/reset-link`)
    const entered = await a!.browser.ok<Entered>('POST', `/games/${id}/enter`, { key: b!.key })
    expect(entered.switched).toBe(false)
  })

  it('tells the organiser when their browser switches player', async () => {
    const { organiser, id, players } = await setUp()
    await organiser.ok<Entered>('POST', `/games/${id}/enter`, { key: players[0]!.key })
    const entered = await organiser.ok<Entered>('POST', `/games/${id}/enter`, { key: players[1]!.key })
    expect(entered).toEqual({ playerName: 'Ben', switched: true })
  })
})

describe('catalogue', () => {
  it('reads the reference data once, not on every request', async () => {
    const { organiser, path } = await setUp()
    await organiser.ok('GET', '/catalogue')
    const prepare = vi.spyOn(env.DB, 'prepare')
    try {
      await organiser.ok('GET', path)
      await organiser.ok('PUT', `${path}/details`, { title: 'Again', plannedDate: null, note: '' })
      const reference = /from "(expansion|faction|colour|faction_colour)"/
      expect(prepare.mock.calls.map(([query]) => query).filter((query) => reference.test(query))).toEqual([])
    } finally {
      prepare.mockRestore()
    }
  })
})

describe('the game limit', () => {
  it('stops a fifty-first game until one is deleted', async () => {
    const organiser = await signedIn()
    const ids: string[] = []
    for (let i = 0; i < 50; i++) ids.push((await organiser.ok<{ id: string }>('POST', '/games', newGame)).id)
    const refused = await organiser.send('POST', '/games', newGame)
    expect(refused.status).toBe(409)
    expect(await refused.json()).toEqual({ error: 'You can have 50 games at once. Delete one to make room.' })
    await organiser.ok('DELETE', `/games/${ids[0]}`)
    expect((await organiser.send('POST', '/games', newGame)).status).toBe(201)
  })
})

describe('secrecy over HTTP', () => {
  const seen = (view: GameView) => JSON.stringify({ ...view, factionIds: [], colourIds: [] })
  const same = ['arborec', 'winnu', 'xxcha-kingdom', 'nomad']

  async function viewsOf(game: Awaited<ReturnType<typeof setUp>>, viewer: number) {
    return Promise.all(
      [game.organiser, game.players[viewer]!.browser].map((browser) => browser.ok<GameView>('GET', game.path)),
    )
  }

  it('hides bans while banning and rankings until the game is ready, for the organiser and other players', async () => {
    const game = await setUp({ playerNames: ['Hannah', 'Marcus', 'Priya', 'Rachel', 'Thomas'], colourMode: 'players' })
    const { organiser, path, players } = game
    await organiser.ok<GameView>('POST', `${path}/start`)
    const colours = (await organiser.ok<GameView>('GET', path)).colourIds
    const [a] = players

    await a!.browser.ok<GameView>('PUT', `${a!.path}/ban`, { factionId: 'empyrean' })
    for (const view of await viewsOf(game, 1)) {
      expect(view.players[0]).toMatchObject({ submitted: true, ban: null })
      expect(seen(view)).not.toContain('empyrean')
    }
    for (const p of players.slice(1)) await p.browser.ok<GameView>('PUT', `${p.path}/ban`, { factionId: null })

    for (const view of await viewsOf(game, 1)) expect(view.players[0]!.ban).toEqual({ factionId: 'empyrean', byOrganiser: false })
    const ownColours = [...colours].reverse()
    await a!.browser.ok<GameView>('PUT', `${a!.path}/ranking`, { factionIds: [...same].reverse(), colourIds: ownColours })
    for (const view of await viewsOf(game, 1)) {
      expect(view.players[0]).toMatchObject({ submitted: true, ranking: null, colourRanking: null })
      expect(seen(view)).not.toContain(ownColours[0])
    }
    expect((await a!.browser.ok<GameView>('GET', path)).me!.ranking).toEqual([...same].reverse())

    for (const p of players.slice(1)) {
      await p.browser.ok<GameView>('PUT', `${p.path}/ranking`, { factionIds: same, colourIds: colours })
    }
    for (const view of await viewsOf(game, 1)) {
      expect(view.stage).toBe('leftover')
      expect(view.players.every((p) => p.ranking === null)).toBe(true)
      expect(view.players.filter((p) => p.result?.factionId)).toHaveLength(4)
    }

    const turn = (await organiser.ok<GameView>('GET', path)).turnPlayerId
    const leftover = players.find((p) => p.id === turn)!
    const available = (await leftover.browser.ok<GameView>('GET', path)).factionIds
    await leftover.browser.ok<GameView>('PUT', `${leftover.path}/pick`, { factionId: available[0], colourIds: [] })
    for (const view of await viewsOf(game, 1)) {
      expect(view.stage).toBe('ready')
      expect(view.players.every((p) => p.ranking !== null && p.result?.factionId)).toBe(true)
    }
  })

  it('hides dealt sets and picks until the game is ready when sets are hidden', async () => {
    const game = await setUp({ method: 'dealt_sets', setSize: 3, setsVisible: false, speakerMode: 'random' })
    const { organiser, path, players } = game
    await organiser.ok<GameView>('POST', `${path}/start`)
    const own = await Promise.all(players.map(async (p) => (await p.browser.ok<GameView>('GET', path)).me!.set))
    const [first, second] = [own[0]!, own[1]!]
    await players[0]!.browser.ok<GameView>('PUT', `${players[0]!.path}/pick`, { factionId: first[0], colourIds: [] })

    const views = await Promise.all([organiser, players[1]!.browser].map((b) => b.ok<GameView>('GET', path)))
    for (const view of views) {
      expect(view.players[0]).toMatchObject({ submitted: true, set: null, result: null })
      for (const id of first) expect(seen(view)).not.toContain(id)
    }
    expect(views[0]!.players.every((p) => p.set === null)).toBe(true)
    for (const id of second) expect(seen(views[0]!)).not.toContain(id)
    expect(views[1]!.players[0]!.set).toBeNull()

    for (const [i, p] of players.slice(1).entries()) {
      await p.browser.ok<GameView>('PUT', `${p.path}/pick`, { factionId: own[i + 1]![0], colourIds: [] })
    }
    for (const view of await viewsOf(game, 1)) {
      expect(view.stage).toBe('ready')
      expect(view.players.map((p) => p.set)).toEqual(
        view.players.map((p) => own[players.findIndex((q) => q.id === p.id)]),
      )
      expect(view.players.map((p) => p.result!.factionId)).toEqual(
        view.players.map((p) => own[players.findIndex((q) => q.id === p.id)]![0]),
      )
    }
  })

  it('hides choices from a player who has already made their own', async () => {
    const game = await setUp({ colourMode: 'players' })
    const { organiser, path, players } = game
    const [a, b, c] = players
    await organiser.ok<GameView>('POST', `${path}/start`)
    await a!.browser.ok<GameView>('PUT', `${a!.path}/ban`, { factionId: 'empyrean' })
    await b!.browser.ok<GameView>('PUT', `${b!.path}/ban`, { factionId: 'arborec' })
    const banning = await b!.browser.ok<GameView>('GET', path)
    expect(banning.players[0]).toMatchObject({ submitted: true, ban: null })
    expect(JSON.stringify(banning.players)).not.toContain('empyrean')

    await c!.browser.ok<GameView>('PUT', `${c!.path}/ban`, { factionId: null })
    await a!.browser.ok<GameView>('PUT', `${a!.path}/ranking`, {
      factionIds: ['nomad', 'winnu', 'xxcha-kingdom'],
      colourIds: ['pink'],
    })
    await b!.browser.ok<GameView>('PUT', `${b!.path}/ranking`, {
      factionIds: ['winnu', 'xxcha-kingdom', 'yssaril-tribes'],
      colourIds: ['red'],
    })
    const ranking = await b!.browser.ok<GameView>('GET', path)
    expect(ranking.players[0]).toMatchObject({ submitted: true, ranking: null, colourRanking: null })
    expect(JSON.stringify(ranking.players)).not.toMatch(/nomad|pink/)
  })

  it('does not let the organiser choose for a player whose offered factions are hidden', async () => {
    const game = await setUp({ method: 'dealt_sets', setSize: 3, setsVisible: false, speakerMode: 'random' })
    const { organiser, path, players } = game
    await organiser.ok<GameView>('POST', `${path}/start`)
    const [a, b] = await Promise.all(players.map(async (p) => (await p.browser.ok<GameView>('GET', path)).me!.set))
    for (const factionId of [a![0], b![0]]) {
      const named = await organiser.send('PUT', `${players[0]!.path}/pick`, { factionId, colourIds: [] })
      expect(named.status).toBe(403)
      expect(await named.json()).toEqual({ error: 'What each player has been offered is hidden. To choose for this player, open their link in a private window.' })
    }
    const view = await organiser.ok<GameView>('GET', path)
    expect(view.players[0]).toMatchObject({ submitted: false, set: null })
  })

  it('shows dealt sets but not picks until the game is ready when sets are visible', async () => {
    const game = await setUp({ method: 'dealt_sets', setSize: 3, setsVisible: true, speakerMode: 'random' })
    const { organiser, path, players } = game
    await organiser.ok<GameView>('POST', `${path}/start`)
    const own = await Promise.all(players.map(async (p) => (await p.browser.ok<GameView>('GET', path)).me!.set))
    await players[0]!.browser.ok<GameView>('PUT', `${players[0]!.path}/pick`, { factionId: own[0]![0], colourIds: [] })

    for (const view of await viewsOf(game, 1)) {
      expect(view.players.map((p) => p.set)).toEqual(
        view.players.map((p) => own[players.findIndex((q) => q.id === p.id)]),
      )
      expect(view.players[0]).toMatchObject({ submitted: true, result: null })
    }
    for (const [i, p] of players.slice(1).entries()) {
      await p.browser.ok<GameView>('PUT', `${p.path}/pick`, { factionId: own[i + 1]![0], colourIds: [] })
    }
    for (const view of await viewsOf(game, 1)) {
      expect(view.stage).toBe('ready')
      expect(view.players.every((p) => p.result?.factionId)).toBe(true)
    }
  })
})

describe('factions assigned by the organiser', () => {
  const assigned = { method: 'assigned', speakerMode: 'table' }

  it('runs from creation to ready, with players seeing each faction as it is assigned', async () => {
    const { organiser, path, players } = await setUp(assigned)
    await organiser.ok('POST', `${path}/start`)
    const view = await organiser.ok<GameView>('PUT', `${players[0]!.path}/faction`, { factionId: 'arborec' })
    expect(view.stage).toBe('picking')
    const seen = await players[1]!.browser.ok<GameView>('GET', path)
    expect(seen.players.find((p) => p.id === players[0]!.id)!.result).toMatchObject({ factionId: 'arborec', colourId: null })
    expect((await organiser.send('POST', `${path}/confirm`)).status).toBe(400)
    await organiser.ok('PUT', `${players[1]!.path}/faction`, { factionId: 'winnu' })
    await organiser.ok('PUT', `${players[2]!.path}/faction`, { factionId: 'nekro-virus' })
    const ready = await organiser.ok<GameView>('POST', `${path}/confirm`)
    expect(ready.stage).toBe('ready')
    expect(ready.players.map((p) => p.result!.colourId).sort()).toEqual(['green', 'orange', 'red'])
  })

  it('changes and clears an assigned faction, reading the game back each time', async () => {
    const { organiser, path, players } = await setUp(assigned)
    await organiser.ok('POST', `${path}/start`)
    const first = players[0]!
    const resultOf = async () => (await organiser.ok<GameView>('GET', path)).players.find((p) => p.id === first.id)!.result
    await organiser.ok('PUT', `${first.path}/faction`, { factionId: 'arborec' })
    expect(await resultOf()).toMatchObject({ factionId: 'arborec' })
    await organiser.ok('PUT', `${first.path}/faction`, { factionId: 'winnu' })
    expect(await resultOf()).toMatchObject({ factionId: 'winnu' })
    await organiser.ok('PUT', `${first.path}/faction`, { factionId: null })
    expect(await resultOf()).toBeNull()
  })

  it('refuses a faction another player holds, and changes nothing', async () => {
    const { organiser, path, players } = await setUp(assigned)
    await organiser.ok('POST', `${path}/start`)
    await organiser.ok('PUT', `${players[0]!.path}/faction`, { factionId: 'arborec' })
    const refused = await organiser.send('PUT', `${players[1]!.path}/faction`, { factionId: 'arborec' })
    expect(refused.status).toBe(409)
    expect(await refused.json()).toMatchObject({ error: 'Another player has that faction.' })
    const view = await organiser.ok<GameView>('GET', path)
    expect(view.players.find((p) => p.id === players[1]!.id)!.result).toBeNull()
  })

  it('keeps assigning and confirming to the organiser', async () => {
    const { organiser, path, players } = await setUp(assigned)
    await organiser.ok('POST', `${path}/start`)
    const player = players[0]!
    expect((await player.browser.send('PUT', `${player.path}/faction`, { factionId: 'arborec' })).status).toBe(403)
    expect((await player.browser.send('POST', `${path}/confirm`)).status).toBe(403)
    expect((await organiser.ok<GameView>('GET', path)).players.every((p) => p.result === null)).toBe(true)
  })

  it('counts the players who hold a faction while the organiser is assigning', async () => {
    const { organiser, id, path, players } = await setUp(assigned)
    await organiser.ok('POST', `${path}/start`)
    await organiser.ok('PUT', `${players[0]!.path}/faction`, { factionId: 'arborec' })
    const { games } = await organiser.ok<{ games: { id: string; method: string; doneCount: number }[] }>('GET', '/games')
    expect(games.find((g) => g.id === id)).toMatchObject({ method: 'assigned', doneCount: 1 })
  })
})
