import { expect, it } from 'vitest'
import { boardBySlug } from '../../worker/map/boards.ts'
import { starting, usualOptions, writeSaved } from '../../worker/map/link.ts'
import { type Browser, signedIn } from './browser.ts'

type Listed = { id: string; link: string; savedAt: string }

const board = boardBySlug.get('8-hyperlanes')!
const named = (name: string, tiles: Record<string, string> = {}) => {
  const start = starting(board)
  return writeSaved({ ...start, locked: Object.keys(tiles), options: { pairs: false, redShare: 1 / 3, minAlpha: 3, minBeta: 0, minLegendary: 1, maxLegendary: 4 }, name, map: { ...start.map, tiles, homes: { 1: '17', 4: '4' } }, weights: { ...start.weights, tech: 0.25 } })
}
const first = board.spaces.find((s) => s.kind === 'system')!
const full = named('Friday & friends', { [`${first.q},${first.r}`]: '27' })
const list = async (browser: Browser) => (await browser.ok<{ maps: Listed[] }>('GET', '/maps')).maps
const save = (browser: Browser, id: string, link: string) => browser.send('PUT', `/maps/${id}`, { link })

it('saves a map exactly as its link describes it, then replaces it', async () => {
  const browser = await signedIn()
  const id = crypto.randomUUID()
  expect((await save(browser, id, full)).status).toBe(200)
  expect(await list(browser)).toMatchObject([{ id, link: full }])
  const three = starting(boardBySlug.get('3-standard')!)
  const smaller = writeSaved({ ...three, locked: [], options: usualOptions(three.map), name: 'Three of us' })
  expect((await save(browser, id, smaller)).status).toBe(200)
  expect(await list(browser)).toMatchObject([{ id, link: smaller }])
})

it('keeps each organiser’s maps to themselves', async () => {
  const [owner, other] = [await signedIn(), await signedIn()]
  const id = crypto.randomUUID()
  await save(owner, id, full)
  expect(await list(other)).toEqual([])
  expect((await save(other, id, named('Mine now'))).status).toBe(404)
  expect((await other.send('DELETE', `/maps/${id}`)).status).toBe(404)
  expect(await list(owner)).toMatchObject([{ id, link: full }])
  expect((await owner.send('DELETE', `/maps/${id}`)).status).toBe(200)
  expect(await list(owner)).toEqual([])
})

it('refuses a map with no name or a link it cannot read', async () => {
  const browser = await signedIn()
  expect((await save(browser, crypto.randomUUID(), named(''))).status).toBe(400)
  expect((await save(browser, crypto.randomUUID(), '?spaces=27,nonsense&name=Broken')).status).toBe(400)
  expect(await list(browser)).toEqual([])
})

it('stops at 100 maps, but still saves changes to one of them', async () => {
  const browser = await signedIn()
  const ids = Array.from({ length: 100 }, () => crypto.randomUUID())
  const small = `?spaces=${'_,'.repeat(5)}_&sets=&name=Small`
  await Promise.all(ids.map((id) => save(browser, id, small)))
  const refused = await save(browser, crypto.randomUUID(), small)
  expect(refused.status).toBe(409)
  expect((await save(browser, ids[0]!, full)).status).toBe(200)
  expect(await list(browser)).toHaveLength(100)
})
