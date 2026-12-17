import type { Catalogue } from '../draft/model.ts'
import type { Db } from './client.ts'

export async function loadCatalogue(db: Db): Promise<Catalogue> {
  const [expansions, factions, colours, factionColours] = await Promise.all([
    db.selectFrom('expansion').select(['id', 'name', 'requires_id as requiresId']).orderBy('position').execute(),
    db.selectFrom('faction').select(['id', 'name', 'expansion_id as expansionId']).orderBy('id').execute(),
    db.selectFrom('colour').select(['id', 'name']).orderBy('position').execute(),
    db.selectFrom('faction_colour').select(['faction_id', 'colour_id']).orderBy('rank').execute(),
  ])
  return {
    expansions,
    colours,
    factions: factions.map((f) => ({
      ...f,
      colourIds: factionColours.filter((c) => c.faction_id === f.id).map((c) => c.colour_id),
    })),
  }
}

let cached: Catalogue | null = null

export async function cachedCatalogue(db: Db): Promise<Catalogue> {
  cached ??= await loadCatalogue(db)
  return cached
}
