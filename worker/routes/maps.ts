import { Hono } from 'hono'
import { type AppEnv, type Ctx, requireOrganiser } from '../context.ts'
import { deleteMap, listMaps, saveMap, type SavedMap } from '../db/maps.ts'
import { GameError } from '../draft/model.ts'
import { readLink, writeLink } from '../map/link.ts'
import { body, schemas } from './validation.ts'

const organiserId = (c: Ctx) => requireOrganiser(c, 'Sign in to save maps.').id
const described = ({ id, savedAt, shared }: SavedMap) => ({ id, savedAt, link: writeLink(shared) })

export const mapRoutes = new Hono<AppEnv>()
  .get('/', async (c) => c.json({ maps: (await listMaps(c.get('db'), organiserId(c))).map(described) }, 200))
  .put('/:mapId', body(schemas.savedMap), async (c) => {
    const organiser = organiserId(c)
    const shared = readLink(c.req.valid('json').link)
    if (!shared) throw new GameError('invalid', 'This map cannot be read, so it was not saved.')
    if (!shared.name) throw new GameError('invalid', 'Enter a name.')
    const saved = { id: c.req.param('mapId'), savedAt: new Date().toISOString(), shared: { ...shared, name: shared.name } }
    await saveMap(c.get('db'), c.env.DB, organiser, saved)
    return c.json(described(saved), 200)
  })
  .delete('/:mapId', async (c) => {
    await deleteMap(c.get('db'), organiserId(c), c.req.param('mapId'))
    return c.json({ ok: true }, 200)
  })
