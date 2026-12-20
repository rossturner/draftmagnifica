import type { Ctx } from '../context.ts'
import type { Game } from '../draft/model.ts'
import { viewPlay, viewScreen, type PlayView, type ScreenView } from '../play/view.ts'
import type { GameRoom } from './room.ts'

declare const __BUILD__: string

export type LiveMessage = { build: string; version: number } & ({ kind: 'changed' } | { kind: 'deleted' } | { kind: 'play'; play: PlayView } | { kind: 'screen'; screen: ScreenView })

type Exports = { GameRoom: DurableObjectNamespace<GameRoom> }
export const room = (c: Ctx, gameId: string) => (c.executionCtx.exports as unknown as Exports).GameRoom.getByName(gameId)

async function send(c: Ctx, gameId: string, messages: () => { player: LiveMessage; screen: LiveMessage }): Promise<void> {
  try {
    const { player, screen } = messages()
    await room(c, gameId).tell({ player: JSON.stringify(player), screen: JSON.stringify(screen) })
  } catch (error) {
    console.error(error)
  }
}

export function tellRoom(c: Ctx, before: Game, after: Game, version: number): Promise<void> {
  return send(c, after.id, () => {
    const base = { build: __BUILD__, version }
    const play = viewPlay(after)
    const recorded = after.records !== before.records && before.records.length > 0
    const player: LiveMessage = recorded && play ? { ...base, kind: 'play', play } : { ...base, kind: 'changed' }
    const screen: LiveMessage = play ? { ...base, kind: 'screen', screen: viewScreen(after, play) } : player
    return { player, screen }
  })
}

export function tellDeleted(c: Ctx, gameId: string, version: number): Promise<void> {
  return send(c, gameId, () => {
    const deleted: LiveMessage = { build: __BUILD__, version, kind: 'deleted' }
    return { player: deleted, screen: deleted }
  })
}
