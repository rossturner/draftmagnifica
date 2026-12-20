import { type Context, Hono } from 'hono'
import { createMiddleware } from 'hono/factory'
import { playerFromKey, playerKey } from '../auth/links.ts'
import { type AppEnv, requireOrganiser } from '../context.ts'
import { cachedCatalogue } from '../db/catalogue.ts'
import { insertGame, listGames } from '../db/games.ts'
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
import { type Catalogue, type Game, GameError } from '../draft/model.ts'
import { handForTurn, viewGame } from '../draft/view.ts'
import { access, chance, changeGame, findGame, rememberedPlayer, requireManager, setPlayer } from '../game-access.ts'
import { body, schemas } from './validation.ts'

type Change = (game: Game, catalogue: Catalogue, actor: Actor) => Game

async function change(c: Context<AppEnv>, apply: Change) {
  const { game, actor, catalogue } = await changeGame(c, (g, a, cat) => apply(g, cat, a))
  return c.json(viewGame(game, actor, catalogue), 200)
}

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
  .get('/games/:gameId', anyone, async (c) =>
    c.json(viewGame(c.get('game')!, c.get('actor')!, await cachedCatalogue(c.get('db'))), 200),
  )
  .put('/games/:gameId', manager, body(schemas.gameForm), (c) => {
    const form = c.req.valid('json')
    return manage(c, (game, catalogue) => updateGame(game, form, catalogue, chance))
  })
  .delete('/games/:gameId', manager, async (c) => {
    await c.get('db').deleteFrom('game').where('id', '=', c.get('game')!.id).execute()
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
    return manage(c, (game, catalogue) => updateSettings(game, settings, catalogue))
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
