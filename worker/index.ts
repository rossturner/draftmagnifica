import { Hono } from 'hono'
import { csrf } from 'hono/csrf'
import { HTTPException } from 'hono/http-exception'
import { type AppEnv, withContext } from './context.ts'
import { GameError } from './draft/model.ts'
import { authRoutes } from './routes/auth.ts'
import { gameRoutes } from './routes/games.ts'
import { mapRoutes } from './routes/maps.ts'

const statuses = { invalid: 400, forbidden: 403, not_found: 404, conflict: 409 } as const

const app = new Hono<AppEnv>()
  .basePath('/api')
  .use(async (c, next) => {
    await next()
    c.header('Cache-Control', 'no-store')
    c.header('Referrer-Policy', 'no-referrer')
  })
  .use(csrf())
  .use(withContext)
  .route('/auth', authRoutes)
  .route('/maps', mapRoutes)
  .route('/', gameRoutes)

app.notFound((c) => c.json({ error: 'The page asked for something the site does not have. Reload the page and try again.' }, 404))
app.onError((error, c) => {
  if (error instanceof GameError) {
    return c.json({ error: error.message, ...(error.field ? { field: error.field } : {}) }, statuses[error.code])
  }
  if (error instanceof HTTPException) return c.json({ error: 'The page sent something the site cannot accept. Reload the page and try again.' }, error.status)
  console.error(error)
  return c.json({ error: 'Something went wrong.' }, 500)
})

export { GameRoom } from './live/room.ts'
export type AppType = typeof app
export default app
