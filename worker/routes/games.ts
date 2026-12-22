import { type Context, Hono } from 'hono'
import { createMiddleware } from 'hono/factory'
import { playerFromKey, playerKey } from '../auth/links.ts'
import { type AppEnv, requireOrganiser } from '../context.ts'
import { cachedCatalogue } from '../db/catalogue.ts'
import { connectable, insertGame, listGames } from '../db/games.ts'
import {
  type Actor,
  addPlayer,
  assignFaction,
  confirmAssignments,
  createGame,
  removePlayer,
  renamePlayer,
  replacePlayer,
  resetLink,
  restartDraft,
  setSeats,
  setSpeaker,
  startDraft,
  submitBan,
  submitPick,
  submitRanking,
  updateDetails,
  updateGame,
  updateSettings,
} from '../draft/game.ts'
import { placeSystem, restartBuild, setMap, undoPlacement } from '../draft/map.ts'
import { pickMilty, rerollSharedSystems, rerollSlices, setSliceRules, takeBackPick } from '../milty/draft.ts'
import { type Catalogue, type Game, GameError } from '../draft/model.ts'
import { handForTurn, viewGame } from '../draft/view.ts'
import { assignCards, keepReference } from '../twilight/draft.ts'
import { chooseStarting, keepSplice, restartSplice, startSplice } from '../twilight/splice.ts'
import { recordAction, startPlay, undoRecord } from '../play/actions.ts'
import { viewScreen } from '../play/view.ts'
import { room, tellDeleted } from '../live/tell.ts'
import { access, chance, changeGame, findGame, isInGame, rememberedPlayer, requireManager, setPlayer } from '../game-access.ts'
import { body, schemas } from './validation.ts'

type Change = (game: Game, catalogue: Catalogue, actor: Actor) => Game

async function change(c: Context<AppEnv>, apply: Change) {
  const { game, actor, catalogue } = await changeGame(c, (g, a, cat) => apply(g, cat, a))
  return c.json(viewGame(game, actor, catalogue), 200)
}

const stampOf = (requestId: string) => ({ requestId, at: new Date().toISOString() })

const manage = (c: Context<AppEnv>, apply: Change) =>
  change(c, (game, catalogue, actor) => {
    requireManager(actor)
    return apply(game, catalogue, actor)
  })

const organiserOnly = createMiddleware<AppEnv>(async (c, next) => {
  requireOrganiser(c)
  await next()
})

const [anyone, manager] = [access('anyone'), access('manager')]

export const gameRoutes = new Hono<AppEnv>()
  .get('/catalogue', async (c) => c.json(await cachedCatalogue(c.get('db')), 200))
  .get('/games', async (c) => c.json({ games: await listGames(c.get('db'), requireOrganiser(c).id) }, 200))
  .post('/games', organiserOnly, body(schemas.newGame), async (c) => {
    const organiser = requireOrganiser(c)
    const catalogue = await cachedCatalogue(c.get('db'))
    const game = createGame(c.req.valid('json'), organiser.id, new Date().toISOString(), catalogue, chance)
    await insertGame(c.get('db'), c.env.DB, game)
    return c.json({ id: game.id }, 201)
  })
  .get('/games/:gameId/live', async (c) => {
    if (c.req.header('Upgrade') !== 'websocket') throw new GameError('invalid', 'This address takes a live connection.')
    const origin = c.req.header('Origin')
    if (origin && (!URL.canParse(origin) || new URL(origin).host !== new URL(c.req.url).host)) throw new GameError('forbidden', 'Open the game on this site.')
    const game = await connectable(c.get('db'), c.req.param('gameId'))
    if (!game) throw new GameError('not_found', 'This game does not exist.')
    const screen = c.req.query('screen') === '1'
    if (!screen && !(await isInGame(c, game))) throw new GameError('forbidden', 'Open your personal link to see this game.')
    return room(c, game.id).fetch(c.req.raw)
  })
  .get('/games/:gameId', anyone, async (c) =>
    c.json(viewGame(c.get('game')!, c.get('actor')!, await cachedCatalogue(c.get('db'))), 200),
  )
  .put('/games/:gameId', manager, body(schemas.gameForm), (c) => {
    const form = c.req.valid('json')
    return manage(c, (game, catalogue) => updateGame(game, form, catalogue, chance))
  })
  .delete('/games/:gameId', manager, async (c) => {
    const game = c.get('game')!
    await c.get('db').deleteFrom('game').where('id', '=', game.id).execute()
    c.executionCtx.waitUntil(tellDeleted(c, game.id, game.version + 1))
    return c.json({ ok: true }, 200)
  })
  .post('/games/:gameId/enter', body(schemas.key), async (c) => {
    const game = await findGame(c)
    const { key } = c.req.valid('json')
    const player = await playerFromKey(c.env.LINK_SECRET, game, key)
    if (!player) throw new GameError('forbidden', 'This link no longer works. Ask the organiser for a new one.')
    const previous = await rememberedPlayer(c, game)
    setPlayer(c, game.id, key)
    const switched = previous !== null && previous.id !== player.id
    return c.json({ playerName: player.name, switched }, 200)
  })
  .get('/games/:gameId/links', manager, async (c) => {
    const game = c.get('game')!
    const links = await Promise.all(
      game.players.map(async (p) => {
        const url = new URL(`/game/${game.id}`, c.req.url)
        url.searchParams.set('key', await playerKey(c.env.LINK_SECRET, game, p))
        return { playerId: p.id, url: url.href }
      }),
    )
    return c.json({ links }, 200)
  })
  .put('/games/:gameId/details', manager, body(schemas.details), (c) => {
    const details = c.req.valid('json')
    return manage(c, (game) => updateDetails(game, details))
  })
  .put('/games/:gameId/settings', manager, body(schemas.settings), (c) => {
    const settings = c.req.valid('json')
    return manage(c, (game, catalogue) => updateSettings(game, settings, catalogue, chance))
  })
  .put('/games/:gameId/map', manager, body(schemas.layout), (c) => {
    const choice = c.req.valid('json')
    return manage(c, (game) => setMap(game, choice))
  })
  .get('/games/:gameId/map/hand', manager, (c) => c.json(handForTurn(c.get('game')!), 200))
  .post('/games/:gameId/map/placements', anyone, body(schemas.placement), (c) => {
    const move = c.req.valid('json')
    return change(c, (game, _catalogue, actor) => placeSystem(game, actor, move))
  })
  .delete('/games/:gameId/map/placements/last', anyone, body(schemas.undo), (c) => {
    const { position } = c.req.valid('json')
    return change(c, (game, _catalogue, actor) => undoPlacement(game, actor, position))
  })
  .post('/games/:gameId/twilight/keeps', anyone, body(schemas.twilightKeep), (c) => {
    const choice = c.req.valid('json')
    return change(c, (game, _catalogue, actor) => keepReference(game, actor, choice))
  })
  .post('/games/:gameId/twilight/splice/keeps', anyone, body(schemas.twilightKeep), (c) => {
    const choice = c.req.valid('json')
    return change(c, (game, _catalogue, actor) => keepSplice(game, actor, choice))
  })
  .put('/games/:gameId/twilight/starting', anyone, body(schemas.twilightStarting), (c) => {
    const { cards } = c.req.valid('json')
    return change(c, (game, _catalogue, actor) => chooseStarting(game, actor, cards))
  })
  .post('/games/:gameId/twilight/splice', manager, (c) => manage(c, (game) => startSplice(game, chance)))
  .post('/games/:gameId/twilight/splice/restart', manager, (c) => manage(c, (game) => restartSplice(game, chance)))
  .put('/games/:gameId/twilight/assignment', anyone, body(schemas.twilightAssignment), (c) => {
    const { kingIds, ...cards } = c.req.valid('json')
    return change(c, (game, _catalogue, actor) => assignCards(game, actor, cards, kingIds, chance))
  })
  .post('/games/:gameId/milty/picks', anyone, body(schemas.miltyPick), (c) => {
    const { position, pick } = c.req.valid('json')
    return change(c, (game, catalogue, actor) => pickMilty(game, actor, position, pick, catalogue, chance))
  })
  .post('/games/:gameId/milty/picks/undo', anyone, body(schemas.undo), (c) => {
    const { position } = c.req.valid('json')
    return change(c, (game, _catalogue, actor) => takeBackPick(game, actor, position))
  })
  .post('/games/:gameId/milty/reroll', manager, body(schemas.miltyReroll), (c) => {
    const { slice } = c.req.valid('json')
    return manage(c, (game) => rerollSlices(game, slice, chance))
  })
  .post('/games/:gameId/milty/shared', manager, (c) => manage(c, (game) => rerollSharedSystems(game, chance)))
  .put('/games/:gameId/milty/rules', manager, body(schemas.miltyRules), (c) => {
    const { rules } = c.req.valid('json')
    return manage(c, (game) => setSliceRules(game, rules, chance))
  })
  .post('/games/:gameId/play/start', anyone, body(schemas.playStart), (c) => {
    const { requestId, ...input } = c.req.valid('json')
    return change(c, (game, _catalogue, actor) => startPlay(game, actor, input, stampOf(requestId)))
  })
  .post('/games/:gameId/play/records', anyone, body(schemas.playRecord), (c) => {
    const { requestId, action } = c.req.valid('json')
    return change(c, (game, _catalogue, actor) => recordAction(game, actor, action, stampOf(requestId)))
  })
  .delete('/games/:gameId/play/records/last', anyone, body(schemas.playUndo), (c) => {
    const { counter } = c.req.valid('json')
    return change(c, (game, _catalogue, actor) => undoRecord(game, actor, counter))
  })
  .get('/games/:gameId/screen', async (c) => c.json(viewScreen(await findGame(c)), 200))
  .post('/games/:gameId/map/restart', manager, (c) => manage(c, restartBuild))
  .put('/games/:gameId/seats', manager, body(schemas.seats), (c) => {
    const { playerIds } = c.req.valid('json')
    return manage(c, (game) => setSeats(game, playerIds))
  })
  .put('/games/:gameId/speaker', manager, body(schemas.speaker), (c) => {
    const { playerId } = c.req.valid('json')
    return manage(c, (game) => setSpeaker(game, playerId))
  })
  .post('/games/:gameId/start', manager, (c) => manage(c, (game, catalogue) => startDraft(game, catalogue, chance)))
  .post('/games/:gameId/restart', manager, (c) => manage(c, restartDraft))
  .post('/games/:gameId/confirm', manager, (c) => manage(c, (game, catalogue) => confirmAssignments(game, catalogue, chance)))
  .post('/games/:gameId/players', manager, body(schemas.player), (c) => {
    const { name } = c.req.valid('json')
    return manage(c, (game, catalogue) => addPlayer(game, name, catalogue, chance))
  })
  .put('/games/:gameId/players/:playerId/name', manager, body(schemas.name), (c) => {
    const { name } = c.req.valid('json')
    return manage(c, (game) => renamePlayer(game, c.req.param('playerId'), name))
  })
  .post('/games/:gameId/players/:playerId/replace', manager, body(schemas.player), (c) => {
    const { name } = c.req.valid('json')
    return manage(c, (game) => replacePlayer(game, c.req.param('playerId'), name))
  })
  .post('/games/:gameId/players/:playerId/reset-link', manager, (c) =>
    manage(c, (game) => resetLink(game, c.req.param('playerId'))),
  )
  .put('/games/:gameId/players/:playerId/faction', manager, body(schemas.faction), (c) => {
    const { factionId } = c.req.valid('json')
    return manage(c, (game, catalogue) => assignFaction(game, c.req.param('playerId'), factionId, catalogue))
  })
  .delete('/games/:gameId/players/:playerId', manager, (c) =>
    manage(c, (game, catalogue) => removePlayer(game, c.req.param('playerId'), catalogue, chance)),
  )
  .put('/games/:gameId/players/:playerId/ban', anyone, body(schemas.ban), (c) => {
    const { factionId } = c.req.valid('json')
    return change(c, (game, catalogue, actor) =>
      submitBan(game, actor, c.req.param('playerId'), factionId, catalogue, chance),
    )
  })
  .put('/games/:gameId/players/:playerId/ranking', anyone, body(schemas.ranking), (c) => {
    const { factionIds, colourIds } = c.req.valid('json')
    return change(c, (game, catalogue, actor) =>
      submitRanking(game, actor, c.req.param('playerId'), factionIds, colourIds, catalogue, chance),
    )
  })
  .put('/games/:gameId/players/:playerId/pick', anyone, body(schemas.pick), (c) => {
    const { factionId, colourIds } = c.req.valid('json')
    return change(c, (game, catalogue, actor) =>
      submitPick(game, actor, c.req.param('playerId'), factionId, colourIds, catalogue, chance),
    )
  })
