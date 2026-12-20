import { Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { randomToken, sameText, sha256 } from '../auth/crypto.ts'
import { authorizeUrl, fetchProfile, providers, type ProviderName } from '../auth/providers.ts'
import { deleteOrganiser, renameOrganiser, signIn, signOut } from '../auth/sessions.ts'
import { tellDeleted } from '../live/tell.ts'
import { body, schemas } from './validation.ts'
import { type AppEnv, clearSession, cookieOptions, requireOrganiser, sessionToken, setSession } from '../context.ts'

const OAUTH_COOKIE = 'oauth'
const OAUTH_SECONDS = 10 * 60

const redirectUri = (url: string, provider: ProviderName) => new URL(`/api/auth/${provider}/callback`, url).href

export const authRoutes = new Hono<AppEnv>()
  .get('/me', (c) => {
    const organiser = c.get('organiser')
    return c.json({ organiser: organiser && { displayName: organiser.displayName, email: organiser.email } }, 200)
  })
  .put('/me', body(schemas.displayName), async (c) => {
    const { displayName } = c.req.valid('json')
    const organiser = requireOrganiser(c)
    await renameOrganiser(c.get('db'), organiser.id, displayName)
    return c.json({ organiser: { displayName, email: organiser.email } }, 200)
  })
  .delete('/me', async (c) => {
    const games = await deleteOrganiser(c.get('db'), requireOrganiser(c).id)
    for (const game of games) c.executionCtx.waitUntil(tellDeleted(c, game.id, game.version + 1))
    clearSession(c)
    return c.json({ ok: true }, 200)
  })
  .post('/sign-out', async (c) => {
    const token = clearSession(c)
    if (token) await signOut(c.get('db'), token)
    return c.json({ ok: true }, 200)
  })
  .get('/:provider{google|discord}/start', async (c) => {
    const name = c.req.param('provider') as ProviderName
    const [state, verifier] = [randomToken(), randomToken()]
    setCookie(c, OAUTH_COOKIE, `${name}.${state}.${verifier}.${c.req.query('to') === 'map' ? 'map' : 'games'}`, { ...cookieOptions, maxAge: OAUTH_SECONDS })
    return c.redirect(
      authorizeUrl(providers[name], c.env, redirectUri(c.req.url, name), state, await sha256(verifier)),
    )
  })
  .get('/:provider{google|discord}/callback', async (c) => {
    const name = c.req.param('provider') as ProviderName
    const [cookieName, state, verifier, to] = (getCookie(c, OAUTH_COOKIE) ?? '').split('.')
    deleteCookie(c, OAUTH_COOKIE, cookieOptions)
    if (c.req.query('error') === 'access_denied') return c.redirect(to === 'map' ? '/map' : '/')
    const code = c.req.query('code')
    if (cookieName !== name || !state || !verifier || !code || !sameText(c.req.query('state') ?? '', state)) {
      return c.redirect('/?sign-in=failed')
    }
    const profile = await fetchProfile(providers[name], c.env, redirectUri(c.req.url, name), code, verifier)
    if (!profile) return c.redirect('/?sign-in=failed')
    const previous = sessionToken(c)
    if (previous) await signOut(c.get('db'), previous)
    setSession(c, await signIn(c.get('db'), c.env.DB, name, profile, new Date()))
    return c.redirect(to === 'map' ? '/map' : '/games')
  })
