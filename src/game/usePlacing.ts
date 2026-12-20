import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { keys } from '../queries.ts'
import type { Game } from './model.ts'
import { useChange } from './useChange.ts'

export const turnKey = ({ build }: Game) => `${build?.position} ${build?.turn?.playerId}`

export function useErrorUntilNextTurn(error: Error | null, now: string, raisedAt = now): Error | null {
  const [kept, setKept] = useState<{ error: Error | null; turn: string | null }>({ error: null, turn: null })
  if (kept.error !== error) setKept({ error, turn: raisedAt })
  else if (kept.turn !== null && kept.turn !== now) setKept({ error, turn: null })
  return kept.turn === now ? error : null
}

export function usePlacing(game: Game) {
  const client = useQueryClient()
  const change = useChange(game.id, { refusedAfterFetch: true })
  const refusal = useErrorUntilNextTurn(change.error, turnKey(client.getQueryData<Game>(keys.game(game.id)) ?? game))
  return { change, refusal }
}

export type Placing = ReturnType<typeof usePlacing>
