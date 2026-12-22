import type { Catalogue, Chance, Settings } from '../../worker/draft/model.ts'

const factions = (expansionId: string, count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: `${expansionId}-${i + 1}`,
    name: `${expansionId} ${i + 1}`,
    expansionId,
    colourIds: expansionId === 'ds' ? [] : i < 3 ? ['green'] : ['red', 'black'],
  }))

export const catalogue: Catalogue = {
  expansions: [
    { id: 'base', name: 'Base game', requiresId: null },
    { id: 'pok', name: 'Prophecy of Kings', requiresId: 'base' },
    { id: 'te', name: "Thunder's Edge", requiresId: 'base' },
    { id: 'ds', name: 'Discordant Stars', requiresId: 'pok' },
    { id: 'us', name: 'Uncharted Space', requiresId: 'base' },
  ],
  factions: [...factions('base', 17), ...factions('pok', 7), ...factions('te', 5), ...factions('ds', 34)],
  colours: ['red', 'blue', 'yellow', 'purple', 'green', 'black', 'orange', 'pink', 'grey'].map((id) => ({
    id,
    name: id,
  })),
}

export function seeded(seed = 1): Chance {
  let state = seed
  let ids = 0
  return {
    int(below) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      return Math.floor((state / 2 ** 32) * below)
    },
    id: () => `id-${seed}-${++ids}`,
  }
}

/** Leaves every shuffle in its original order. */
export const unshuffled: Chance = { ...seeded(), int: (below) => below - 1 }

export const settings: Settings = {
  expansionIds: [],
  method: 'ban_rank',
  setSize: null,
  setsVisible: null,
  seatMode: 'manual',
  colourMode: 'faction',
  speakerMode: 'table',
  systemMode: 'table',
  mapVisibility: 'start',
  handMode: 'kept',
  setup: 'standard',
  milty: null,
  mode: 'standard',
  twilight: null,
}
