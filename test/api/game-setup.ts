import { Browser, signedIn } from './browser.ts'

export const newGame = {
  title: 'Friday game',
  plannedDate: '2027-01',
  expansionIds: ['pok'],
  method: 'ban_rank',
  setSize: null,
  setsVisible: null,
  seatMode: 'manual',
  colourMode: 'faction',
  speakerMode: 'draft',
  playerNames: ['Ana', 'Ben', 'Cy'],
  organiserSeat: null,
}

export async function setUp(changes: object = {}) {
  const organiser = await signedIn()
  const { id } = await organiser.ok<{ id: string }>('POST', '/games', { ...newGame, ...changes })
  const { links } = await organiser.ok<{ links: { playerId: string; url: string }[] }>('GET', `/games/${id}/links`)
  const players = await Promise.all(
    links.map(async (link) => {
      const browser = new Browser()
      const key = new URL(link.url).searchParams.get('key')!
      await browser.ok('POST', `/games/${id}/enter`, { key })
      return { id: link.playerId, key, browser, path: `/games/${id}/players/${link.playerId}` }
    }),
  )
  return { organiser, id, path: `/games/${id}`, players }
}
