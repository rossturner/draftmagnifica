import { type Catalogue, GameError, type Settings } from './model.ts'

export const MIN_PLAYERS = 3

export const MAX_PLAYERS = 9

export function maxPlayers(expansionIds: readonly string[]): number {
  if (!expansionIds.includes('pok')) return 6
  return expansionIds.includes('te') ? MAX_PLAYERS : 8
}

export function minimumRanking(playerCount: number): number {
  return playerCount <= 3 ? 3 : 4
}

export function factionPool(expansionIds: readonly string[], catalogue: Catalogue): string[] {
  return catalogue.factions
    .filter((f) => f.expansionId === 'base' || expansionIds.includes(f.expansionId))
    .map((f) => f.id)
}

export function maxSetSize(expansionIds: readonly string[], playerCount: number, catalogue: Catalogue): number {
  return Math.floor(factionPool(expansionIds, catalogue).length / playerCount)
}

export function availableColours(
  expansionIds: readonly string[],
  playerCount: number,
  catalogue: Catalogue,
): string[] {
  return catalogue.colours
    .map((c) => c.id)
    .filter((id) => {
      if (id === 'orange' || id === 'pink') return expansionIds.includes('pok')
      if (id === 'grey') return playerCount >= 9
      return true
    })
}

export function checkPlayerCount(expansionIds: readonly string[], playerCount: number): void {
  const max = maxPlayers(expansionIds)
  if (playerCount < MIN_PLAYERS) throw new GameError('invalid', `A game needs at least ${MIN_PLAYERS} players.`)
  if (playerCount > max) {
    const hint = max === 6 ? ' Add Prophecy of Kings for 7 or 8.' : max === 8 ? " Add Thunder's Edge for 9." : ''
    throw new GameError('invalid', `These expansions allow up to ${max} players.${hint}`)
  }
}

export function checkPlayOptions(options: { victoryPoints: number; cardsEach: number }): void {
  if (![10, 12, 14].includes(options.victoryPoints)) throw new GameError('invalid', 'Choose 10, 12 or 14 victory points.', 'victoryPoints')
  if (![1, 2].includes(options.cardsEach)) throw new GameError('invalid', 'Choose one or two strategy cards.', 'cardsEach')
}

export function checkSettings(settings: Settings, playerCount: number, catalogue: Catalogue): void {
  for (const id of settings.expansionIds) {
    const expansion = catalogue.expansions.find((e) => e.id === id)
    if (!expansion || id === 'base') throw new GameError('invalid', 'That expansion is not available.')
    const needs = expansion.requiresId
    if (needs && needs !== 'base' && !settings.expansionIds.includes(needs)) {
      const name = catalogue.expansions.find((e) => e.id === needs)!.name
      throw new GameError('invalid', `${expansion.name} needs ${name}.`)
    }
  }
  checkPlayerCount(settings.expansionIds, playerCount)
  checkPlayOptions(settings)
  if (settings.method === 'dealt_sets') {
    const max = maxSetSize(settings.expansionIds, playerCount, catalogue)
    if (settings.setSize === null || settings.setSize < 2 || settings.setSize > max) {
      throw new GameError('invalid', `Each player can be offered 2 to ${max} factions.`)
    }
    if (settings.setsVisible === null) throw new GameError('invalid', 'Choose whether players can see which factions the others are offered.')
    if (settings.speakerMode === 'draft') {
      throw new GameError('invalid', 'The "Choose from a selection" method has no ranking, so the speaker cannot be the player who got their lowest choice.')
    }
  } else if (settings.setSize !== null || settings.setsVisible !== null) {
    throw new GameError('invalid', 'The number of factions per player and whether players can see what the others are offered apply only to the "Choose from a selection" method.')
  }
  if (settings.systemMode === 'players' && settings.speakerMode === 'table') {
    throw new GameError('invalid', 'The speaker places the first system, so the speaker cannot be decided at the table.')
  }
  if (settings.method === 'assigned') {
    if (settings.speakerMode === 'draft') {
      throw new GameError('invalid', 'The organiser assigns factions in this game, so there is no ranking and the speaker cannot be the player who got their lowest choice.')
    }
    if (settings.colourMode === 'players') {
      throw new GameError('invalid', 'The organiser assigns factions in this game, so players cannot choose colours.')
    }
  }
}
