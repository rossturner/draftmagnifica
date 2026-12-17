import { type Catalogue, type Chance, type ColourMode, shuffle } from './model.ts'

export interface Entrant {
  id: string
  banned: boolean
  joinedAfterBans: boolean
  ranking: readonly string[]
}

export interface Placement {
  id: string
  factionId: string | null
  rankReceived: number | null
  drawPosition: number
  priorityPosition: number
}

export function assignFactions(entrants: readonly Entrant[], chance: Chance): Placement[] {
  const draw = shuffle(entrants, chance)
  const group = (e: Entrant) => (e.joinedAfterBans ? 2 : e.banned ? 1 : 0)
  const order = [0, 1, 2].flatMap((g) => draw.filter((e) => group(e) === g))
  const taken = new Set<string>()
  return order.map((entrant, i) => {
    const index = entrant.ranking.findIndex((f) => !taken.has(f))
    const factionId = entrant.ranking[index] ?? null
    if (factionId) taken.add(factionId)
    return {
      id: entrant.id,
      factionId,
      rankReceived: factionId ? index + 1 : null,
      drawPosition: draw.indexOf(entrant) + 1,
      priorityPosition: i + 1,
    }
  })
}

export interface ColourEntrant {
  id: string
  seat: number
  factionId: string
  ranking: readonly string[]
}

export function assignColours(
  mode: ColourMode,
  inPriorityOrder: readonly ColourEntrant[],
  freeColours: readonly string[],
  catalogue: Catalogue,
  chance: Chance,
): Map<string, string> {
  const free = new Set(freeColours)
  const result = new Map<string, string>()
  const give = (id: string, colour: string) => {
    result.set(id, colour)
    free.delete(colour)
  }

  if (mode === 'players') {
    for (const entrant of inPriorityOrder) {
      const colour = entrant.ranking.find((c) => free.has(c))
      if (colour) give(entrant.id, colour)
    }
  }
  if (mode !== 'random') {
    const bySeat = [...inPriorityOrder].sort((a, b) => a.seat - b.seat)
    const lists = new Map(catalogue.factions.map((f) => [f.id, f.colourIds]))
    const longest = Math.max(...catalogue.factions.map((f) => f.colourIds.length))
    for (let rank = 0; rank < longest; rank++) {
      for (const entrant of bySeat) {
        const colour = lists.get(entrant.factionId)?.[rank]
        if (!result.has(entrant.id) && colour && free.has(colour)) give(entrant.id, colour)
      }
    }
  }
  const rest = shuffle([...free], chance)
  for (const entrant of inPriorityOrder) {
    if (!result.has(entrant.id)) give(entrant.id, rest.shift()!)
  }
  return result
}
