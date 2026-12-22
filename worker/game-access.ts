import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { createMiddleware } from 'hono/factory'
import { playerFromKey } from './auth/links.ts'
import { type AppEnv, cookieOptions, type Ctx } from './context.ts'
import { cachedCatalogue } from './db/catalogue.ts'
import { loadGame, saveGame, StaleGame } from './db/games.ts'
import type { Actor } from './draft/game.ts'
import { settleMap } from './draft/map.ts'
import { type Catalogue, type Chance, type Game, GameError, type Player } from './draft/model.ts'
import { tellRoom } from './live/tell.ts'
import { settleTwilight } from './twilight/splice.ts'

const PLAYER_COOKIE_SECONDS = 400 * 24 * 60 * 60
const ATTEMPTS = 2

const playerCookie = (gameId: string) => `player_${gameId}`

export const chance: Chance = {
  int(below) {
    const limit = Math.floor(2 ** 32 / below) * below
    let value: number
    do value = crypto.getRandomValues(new Uint32Array(1))[0]!
    while (value >= limit)
    return value % below
  },
  id: () => crypto.randomUUID(),
}

export function setPlayer(c: Ctx, gameId: string, key: string): void {
  setCookie(c, playerCookie(gameId), key, { ...cookieOptions, maxAge: PLAYER_COOKIE_SECONDS })
}

function forgetPlayer(c: Ctx, gameId: string): void {
  if (getCookie(c, playerCookie(gameId)) !== undefined) deleteCookie(c, playerCookie(gameId), cookieOptions)
}

export async function findGame(c: Ctx): Promise<Game> {
  const gameId = c.req.param('gameId')!
  const game = await loadGame(c.get('db'), c.env.DB, gameId)
  if (!game) {
    forgetPlayer(c, gameId)
    throw new GameError('not_found', 'This game does not exist.')
  }
  return game
}

type Linked = Pick<Player, 'id' | 'linkVersion'>

export async function rememberedPlayer<P extends Linked>(c: Ctx, game: { id: string; players: P[] }): Promise<P | null> {
  const key = getCookie(c, playerCookie(game.id))
  return key ? playerFromKey(c.env.LINK_SECRET, game, key) : null
}

const plain = (name: string) => name.trim().toLowerCase()

function organisersPlayer(c: Ctx, game: Game): Player | null {
  const organiser = c.get('organiser')
  if (organiser?.id !== game.organiserId) return null
  const namesakes = game.players.filter((p) => plain(p.name) === plain(organiser.displayName))
  return namesakes.length === 1 ? namesakes[0]! : null
}

export const playerHere = async (c: Ctx, game: Game): Promise<Player | null> => (await rememberedPlayer(c, game)) ?? organisersPlayer(c, game)

export async function isInGame(c: Ctx, game: { id: string; organiserId: string; players: Linked[] }): Promise<boolean> {
  return c.get('organiser')?.id === game.organiserId || (await rememberedPlayer(c, game)) !== null
}

export async function actorIn(c: Ctx, game: Game): Promise<Actor> {
  const player = await rememberedPlayer(c, game)
  if (!player) forgetPlayer(c, game.id)
  if (c.get('organiser')?.id === game.organiserId) return { organiser: true, playerId: (player ?? organisersPlayer(c, game))?.id ?? null }
  if (!player) throw new GameError('forbidden', 'Open your personal link to see this game.')
  return { organiser: false, playerId: player.id }
}

export const access = (who: 'anyone' | 'manager') =>
  createMiddleware<AppEnv>(async (c, next) => {
    const game = await findGame(c)
    const actor = await actorIn(c, game)
    if (who === 'manager') requireManager(actor)
    c.set('game', game)
    c.set('actor', actor)
    await next()
  })

export function requireManager(actor: Actor): void {
  if (!actor.organiser) throw new GameError('forbidden', 'Only the organiser can do that.')
}

export async function changeGame(
  c: Ctx,
  change: (game: Game, actor: Actor, catalogue: Catalogue) => Game,
): Promise<{ game: Game; actor: Actor; catalogue: Catalogue }> {
  const db = c.get('db')
  const catalogue = await cachedCatalogue(db)
  for (let attempt = 1; ; attempt++) {
    const before = (attempt === 1 && c.get('game')) || (await findGame(c))
    const after = settleTwilight(settleMap(change(before, await actorIn(c, before), catalogue), chance), chance)
    try {
      await saveGame(db, c.env.DB, before, after)
      const saved = { ...after, version: before.version + 1 }
      c.executionCtx.waitUntil(tellRoom(c, before, saved, saved.version))
      return { game: saved, actor: await actorIn(c, after), catalogue }
    } catch (error) {
      if (!(error instanceof StaleGame)) throw error
      if (attempt === ATTEMPTS) throw new GameError('conflict', 'Someone else changed the game. Try again.')
    }
  }
}
